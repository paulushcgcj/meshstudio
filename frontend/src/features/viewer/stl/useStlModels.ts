/**
 * Loads selected STL model geometries for the viewer.
 *
 * Fetches bytes from the project asset endpoint, parses with STLLoader, and exposes
 * per-file loading/error/ready state. Aborts in-flight requests and disposes geometries
 * when files are deselected, changed, or unmounted.
 *
 * @module features/viewer/stl/useStlModels
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { BufferGeometry } from 'three'
import { repository } from '../../../data/repository'
import type { ProjectFile } from '../../../data/types'
import { prepareStlGeometry } from './loadStl'

/** Load state for one STL file. */
export type StlLoadState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly geometry: BufferGeometry }
  | { readonly status: 'error'; readonly message: string }

export function isRenderableStl(file: ProjectFile): boolean {
  return file.kind === 'model' && file.renderable && file.format === 'stl'
}

function disposeState(state: StlLoadState | undefined): void {
  if (state?.status === 'ready') state.geometry.dispose()
}

/**
 * Fetches and parses selected renderable STL files.
 *
 * @param address - Project folder address (used to build asset URLs).
 * @param files - All project files.
 * @param selectedIds - Currently selected file ids.
 * @returns Per-file load state for selected renderable STLs.
 */
export function useStlModels(
  address: string,
  files: readonly ProjectFile[],
  selectedIds: ReadonlySet<string>,
): Readonly<Record<string, StlLoadState>> {
  const [states, setStates] = useState<Record<string, StlLoadState>>({})
  const statesRef = useRef<Record<string, StlLoadState>>({})
  const controllersRef = useRef<Map<string, AbortController>>(new Map())

  const wanted = useMemo(
    () => files.filter((file) => isRenderableStl(file) && selectedIds.has(file.id)),
    [files, selectedIds],
  )
  const wantedKey = useMemo(() => wanted.map((file) => file.id).join('\0'), [wanted])
  const wantedRef = useRef(wanted)

  useEffect(() => {
    statesRef.current = states
  }, [states])

  useEffect(() => {
    wantedRef.current = wanted
  }, [wanted])

  // Abort in-flight fetches on unmount. Geometries are disposed on state transitions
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
      const next: Record<string, StlLoadState> = {}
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
          const url = repository.assetUrl(address, file.id)
          const response = await fetch(url, { signal: controller.signal, cache: 'no-store' })
          if (!response.ok) {
            throw new Error(`Failed to load model (${response.status} ${response.statusText})`)
          }
          const buffer = await response.arrayBuffer()
          if (controller.signal.aborted) return
          const geometry = prepareStlGeometry(buffer)
          if (controller.signal.aborted) {
            geometry.dispose()
            return
          }
          setStates((prev) => {
            if (controllersRef.current.get(file.id) !== controller) {
              geometry.dispose()
              return prev
            }
            const old = prev[file.id]
            if (old?.status === 'ready' && old.geometry !== geometry) old.geometry.dispose()
            return { ...prev, [file.id]: { status: 'ready', geometry } }
          })
        } catch (error) {
          if (controller.signal.aborted) return
          const message = error instanceof Error ? error.message : 'Failed to load STL model.'
          setStates((prev) => {
            if (controllersRef.current.get(file.id) !== controller) return prev
            return { ...prev, [file.id]: { status: 'error', message } }
          })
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
