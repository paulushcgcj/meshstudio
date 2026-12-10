/**
 * Loads selected 3D model objects for the viewer.
 *
 * Fetches bytes from the project asset endpoint, parses by format (STL/OBJ/3MF/GLB/GLTF),
 * and exposes per-file loading/error/ready state. Aborts in-flight requests and disposes
 * objects when files are deselected, changed, or unmounted.
 *
 * @module features/viewer/stl/useStlModels
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Object3D } from 'three'
import { repository } from '../../../data/repository'
import type { ProjectFile } from '../../../data/types'
import { disposeModelObject, isRenderableModelFormat, prepareModel } from './loadModel'

/** Load state for one model file. */
export type ModelLoadState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly object: Object3D }
  | { readonly status: 'error'; readonly message: string }

/** @deprecated Use ModelLoadState. */
export type StlLoadState = ModelLoadState

export function isRenderableModelFile(file: ProjectFile): boolean {
  return file.kind === 'model' && file.renderable && isRenderableModelFormat(file.format)
}

/** @deprecated Use isRenderableModelFile. */
export const isRenderableStl = isRenderableModelFile

function disposeState(state: ModelLoadState | undefined): void {
  if (state?.status === 'ready') disposeModelObject(state.object)
}

/**
 * Fetches and parses selected renderable model files.
 *
 * @param address - Project folder address (used to build asset URLs).
 * @param files - All project files.
 * @param selectedIds - Currently selected file ids.
 * @returns Per-file load state for selected renderable models.
 */
export function useStlModels(
  address: string,
  files: readonly ProjectFile[],
  selectedIds: ReadonlySet<string>,
): Readonly<Record<string, ModelLoadState>> {
  const [states, setStates] = useState<Record<string, ModelLoadState>>({})
  const statesRef = useRef<Record<string, ModelLoadState>>({})
  const controllersRef = useRef<Map<string, AbortController>>(new Map())

  const wanted = useMemo(
    () => files.filter((file) => isRenderableModelFile(file) && selectedIds.has(file.id)),
    [files, selectedIds],
  )
  const wantedKey = useMemo(() => wanted.map((file) => `${file.id}:${file.format}`).join('\0'), [wanted])
  const wantedRef = useRef(wanted)

  useEffect(() => {
    statesRef.current = states
  }, [states])

  useEffect(() => {
    wantedRef.current = wanted
  }, [wanted])

  // Abort in-flight fetches on unmount. Objects are disposed on state transitions
  // (deselect/replace) so StrictMode's simulated unmount/remount does not invalidate preserved state.
  useEffect(() => {
    const controllers = controllersRef.current
    return () => {
      for (const controller of controllers.values()) controller.abort()
      controllers.clear()
    }
  }, [])

  useEffect(() => {
    const currentWanted = wantedRef.current
    const wantedIds = new Set(currentWanted.map((file) => file.id))

    // Abort and drop states that are no longer wanted.
    for (const [id, controller] of controllersRef.current.entries()) {
      if (!wantedIds.has(id)) {
        controller.abort()
        controllersRef.current.delete(id)
      }
    }

    setStates((prev) => {
      let changed = false
      const next: Record<string, ModelLoadState> = {}
      for (const [id, state] of Object.entries(prev)) {
        if (wantedIds.has(id)) {
          next[id] = state
        } else {
          disposeState(state)
          changed = true
        }
      }
      return changed || Object.keys(prev).length !== Object.keys(next).length ? next : prev
    })

    // Start loads for newly wanted files.
    for (const file of currentWanted) {
      const existing = statesRef.current[file.id]
      if (controllersRef.current.has(file.id)) continue
      // Restart stale "loading" entries left behind by StrictMode cleanup (state preserved, controller gone).
      if (existing?.status === 'ready' || existing?.status === 'error') continue

      const controller = new AbortController()
      controllersRef.current.set(file.id, controller)
      setStates((prev) => {
        const cur = prev[file.id]
        if (cur?.status === 'ready' || (cur?.status === 'loading' && controllersRef.current.get(file.id) === controller)) {
          return prev
        }
        return { ...prev, [file.id]: { status: 'loading' } }
      })

      void (async () => {
        try {
          console.info('[model-viewer] loading model', { address, file: file.name, format: file.format })
          const url = repository.assetUrl(address, file.id)
          const response = await fetch(url, { signal: controller.signal, cache: 'no-store' })
          if (!response.ok) {
            throw new Error(`Failed to load model (${response.status} ${response.statusText})`)
          }
          const buffer = await response.arrayBuffer()
          if (controller.signal.aborted) return
          const object = await prepareModel(buffer, file.format)
          if (controller.signal.aborted) {
            disposeModelObject(object)
            return
          }
          if (controllersRef.current.get(file.id) !== controller) {
            disposeModelObject(object)
            return
          }
          console.info('[model-viewer] model ready', { address, file: file.name })
          setStates((prev) => {
            const old = prev[file.id]
            if (old?.status === 'ready' && old.object !== object) disposeModelObject(old.object)
            return { ...prev, [file.id]: { status: 'ready', object } }
          })
        } catch (error) {
          if (controller.signal.aborted) return
          const message = error instanceof Error ? error.message : 'Failed to load model.'
          console.error('[model-viewer] failed to load model', { address, file: file.name, error })
          setStates((prev) => ({ ...prev, [file.id]: { status: 'error', message } }))
        } finally {
          if (controllersRef.current.get(file.id) === controller) {
            controllersRef.current.delete(file.id)
          }
        }
      })()
    }
  }, [address, wantedKey])

  return states
}
