import type { FC } from 'react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { HintBar } from '../../../components/ui/HintBar'
import { Icon } from '../../../components/ui/Icon'
import type { Crumb } from '../../../components/ui/Breadcrumb'
import { WorkspaceTopBar } from '../../../components/chrome/WorkspaceTopBar'
import { FolderExplorerCard } from '../FolderExplorerCard'
import { SceneCanvas } from '../SceneCanvas'
import { CanvasErrorBoundary } from '../../../components/chrome/CanvasErrorBoundary'
import { TransformToolsCard } from '../TransformToolsCard'
import { DRAG_SCALE, INITIAL_ROTATION } from '../viewerConstants'
import type { ProjectFile, ProjectMeta, Vec3 } from '../../../data/types'
import { useStlModels } from '../stl/useStlModels'
import { parseFrontmatter, deriveDocumentTitle } from '../../../lib/frontmatter'
import { cx } from '../../../lib/cx'

/**
 * STL Visualizer Workspace.
 *
 * Source: `App` in `stitch/stl_visualizer_workspace/code.html:570-665`. State and handlers are ported
 * one-for-one: multi-select visibility, image preview takeover, per-axis rotation shared by the
 * selected models, `+90°` stepping with the source's wrap past 180 (`:652`), wireframe, camera reset,
 * align-to-origin, spread-to-default, linked drag that disables orbit (`:376`), and `info.md` upload
 * repopulating the breadcrumb (`:598-613`).
 *
 * Keyed by `address` by the route, so switching projects resets scene state instead of syncing it in
 * an effect. The design id shown in the breadcrumb comes from `meta`, never from the address: the
 * address is a folder path and would otherwise render as "Design #/3d-printing/makerworld/3381811".
 */
export interface ViewerWorkspaceProps {
  /** Root-relative library path of the folder being viewed. */
  readonly address: string
  readonly files: readonly ProjectFile[]
  readonly meta: ProjectMeta
  readonly isLoadingFiles?: boolean
  readonly hasMoreFiles?: boolean
  readonly isLoadingMoreFiles?: boolean
  readonly onLoadMoreFiles?: () => void
  readonly onNavigateFolders: () => void
}

const ORIGIN: Vec3 = { x: 0, y: 0, z: 0 }

function defaultPositionOf(file: ProjectFile): Vec3 {
  return file.staging?.defaultPosition ?? ORIGIN
}

/** Floating tool button used in the top-right cluster. */
const ToolToggle: FC<{
  active: boolean
  icon: string
  label: string
  onClick: () => void
}> = ({ active, icon, label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={cx(
      'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full transition-colors duration-state-change',
      active
        ? 'bg-light-surface-container-low text-light-primary'
        : 'text-light-on-surface-variant hover:bg-light-surface-container-low',
    )}
  >
    <Icon name={icon} />
    <span data-design-text-token="label-md" className="font-label text-label-md">
      {label}
    </span>
  </button>
)

/** Canvas, floating rails and top chrome for one project's 3D inspection session. */
export const ViewerWorkspace: FC<ViewerWorkspaceProps> = ({
  address,
  files,
  meta,
  isLoadingFiles = false,
  hasMoreFiles = false,
  isLoadingMoreFiles = false,
  onLoadMoreFiles,
  onNavigateFolders,
}) => {
  const models = useMemo(() => files.filter((file) => file.kind === 'model'), [files])

  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(models.filter((file) => file.staging?.initiallyVisible).map((file) => file.id)),
  )

  const stlStates = useStlModels(address, files, selectedIds)
  const [activeImageId, setActiveImageId] = useState<string | null>(null)
  const [rotation, setRotation] = useState<Vec3>(INITIAL_ROTATION)
  const [dragTogether, setDragTogether] = useState(false)
  const [wireframe, setWireframe] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  const [resetSignal, setResetSignal] = useState(0)
  const [positions, setPositions] = useState<Readonly<Record<string, Vec3>>>(() =>
    Object.fromEntries(models.map((file) => [file.id, defaultPositionOf(file)])),
  )

  /** Local meta overrides from an uploaded `info.md`. */
  const [metaOverride, setMetaOverride] = useState<Partial<ProjectMeta>>({})
  const viewMeta: ProjectMeta = { ...meta, ...metaOverride }

  const draggingRef = useRef(false)
  const lastPointRef = useRef({ x: 0, y: 0 })

  const handleSelectFile = useCallback((file: ProjectFile) => {
    // Archives and unreadable documents have nothing to preview or render, so clicking them is a
    // no-op rather than opening the image overlay with a zip inside it.
    if (file.kind === 'archive') return

    if (file.kind === 'model') {
      setActiveImageId(null)
      setSelectedIds((prev) => {
        const next = new Set(prev)
        if (next.has(file.id)) next.delete(file.id)
        else next.add(file.id)
        return next
      })
      return
    }
    setActiveImageId((prev) => (prev === file.id ? null : file.id))
  }, [])

  const handleRotate = useCallback((axis: keyof Vec3, value: number) => {
    setRotation((prev) => ({ ...prev, [axis]: value }))
  }, [])

  /** Steps by `delta`, wrapping back into range the way the source does (`code.html:652`). */
  const handleStepAxis = useCallback((axis: keyof Vec3, delta: number) => {
    setRotation((prev) => {
      const stepped = prev[axis] + delta
      return { ...prev, [axis]: stepped > 180 ? stepped - 360 : stepped }
    })
  }, [])

  const handleAlign = useCallback(() => {
    setPositions((prev) => {
      const next = { ...prev }
      for (const id of selectedIds) next[id] = ORIGIN
      return next
    })
  }, [selectedIds])

  const handleSpread = useCallback(() => {
    setPositions(Object.fromEntries(models.map((file) => [file.id, defaultPositionOf(file)])))
  }, [models])

  const handleDragStart = useCallback((point: { x: number; y: number }) => {
    draggingRef.current = true
    lastPointRef.current = point
  }, [])

  const handleDragMove = useCallback(
    (point: { x: number; y: number }) => {
      if (!draggingRef.current) return
      const dx = (point.x - lastPointRef.current.x) * DRAG_SCALE
      const dz = (point.y - lastPointRef.current.y) * DRAG_SCALE
      lastPointRef.current = point
      if (dx === 0 && dz === 0) return

      setPositions((prev) => {
        const next = { ...prev }
        for (const file of models) {
          if (!selectedIds.has(file.id)) continue
          const current = next[file.id] ?? ORIGIN
          next[file.id] = { x: current.x + dx, y: current.y, z: current.z + dz }
        }
        return next
      })
    },
    [models, selectedIds],
  )

  const handleDragEnd = useCallback(() => {
    draggingRef.current = false
  }, [])

  const handleLoadInfoMdFile = useCallback(async (file: File) => {
    const text = await file.text()
    const { metadata, body } = parseFrontmatter(text)
    const title = deriveDocumentTitle(body) ?? metadata.source_title
    setMetaOverride((prev) => ({
      ...prev,
      ...(title ? { title } : {}),
      ...(metadata.domain ? { domain: metadata.domain.replace(/[[\]'"]/g, '').split(',')[0].trim() } : {}),
      ...(metadata.source_platform ? { platform: metadata.source_platform } : {}),
      ...(metadata.source_author ? { author: metadata.source_author } : {}),
      ...(metadata.updated ? { updated: metadata.updated } : {}),
      // A loaded info.md can name a different design than the folder it sits in.
      ...(metadata.design_id ? { designId: metadata.design_id } : {}),
      ...(metadata.instance_id ? { instanceId: metadata.instance_id } : {}),
    }))
  }, [])

  const crumbs: readonly Crumb[] = [
    { to: '/folders', label: viewMeta.domain, icon: 'folder_open' },
    { to: '/folders', label: viewMeta.platform },
    {
      to: null,
      label: viewMeta.title,
      icon: 'description',
      onActivate: () => setShowInfo((value) => !value),
    },
  ]

  const activeImage = activeImageId ? files.find((file) => file.id === activeImageId) : undefined
  const selectedCount = models.filter((file) => selectedIds.has(file.id)).length
  const stlIssues = models.flatMap((file) => {
    if (!selectedIds.has(file.id)) return []
    const state = stlStates[file.id]
    if (!state || state.status === 'ready') return []
    if (state.status === 'loading') {
      return [{ kind: 'loading' as const, id: file.id, message: `Loading ${file.name}…` }]
    }
    return [{ kind: 'error' as const, id: file.id, message: state.message }]
  })

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-light-surface stitch-dot-grid">
      <main className="absolute inset-0 z-0" aria-label="3D model canvas">
        <CanvasErrorBoundary label="3D model canvas">
          <SceneCanvas
            files={files}
            selectedIds={selectedIds}
            imageOverlayActive={Boolean(activeImage)}
            rotation={rotation}
            wireframe={wireframe}
            positions={positions}
            dragTogether={dragTogether}
            resetSignal={resetSignal}
            stlStates={stlStates}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
          />
        </CanvasErrorBoundary>

        {activeImage ? (
          <div className="absolute inset-0 flex items-center justify-center p-gutter-xl pointer-events-none">
            <div
              role="img"
              aria-label={`${activeImage.name} reference image`}
              className="pointer-events-auto max-w-2xl w-full rounded-lg bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_12px_36px_-8px_rgba(25,28,35,0.12)] overflow-hidden"
            >
              <div className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-light-outline-variant bg-light-surface-container-low">
                <span className="font-title text-title-sm text-light-on-surface">{activeImage.name}</span>
                <span className="font-mono text-mono-xs text-light-on-surface-variant">
                  {`${activeImage.widthPx ?? '?'} × ${activeImage.heightPx ?? '?'} px`}
                </span>
              </div>
              <p className="p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                Reference image preview active — select any 3D file on the left to return to the canvas.
              </p>
            </div>
          </div>
        ) : null}

        {!activeImage && stlIssues.length > 0 ? (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 flex flex-col gap-gutter-xs pointer-events-none">
            {stlIssues.map((issue) => (
              <div
                key={issue.id}
                role={issue.kind === 'error' ? 'alert' : 'status'}
                className={cx(
                  'px-gutter-md py-gutter-sm rounded border font-label text-label-md shadow-sm backdrop-blur-sm',
                  issue.kind === 'error'
                    ? 'bg-light-error-container/90 border-light-error/20 text-light-on-error-container'
                    : 'bg-light-surface-container-lowest/90 border-light-outline-variant text-light-on-surface-variant',
                )}
              >
                {issue.message}
              </div>
            ))}
          </div>
        ) : null}
      </main>

      <WorkspaceTopBar
        crumbs={crumbs}
        projectAddress={address}
        activeScreen="viewer"
        tools={
          <>
            <ToolToggle
              active={wireframe}
              icon="grid_on"
              label="Wireframe"
              onClick={() => setWireframe((value) => !value)}
            />
            <div className="w-px h-4 bg-light-outline-variant" aria-hidden="true" />
            <button
              type="button"
              data-component-id="button-icon"
              data-component-type="button"
              data-component-variant="icon"
              aria-label="Reset camera view"
              onClick={() => setResetSignal((signal) => signal + 1)}
              className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change"
            >
              <Icon name="center_focus_strong" className="text-[18px]" />
            </button>
          </>
        }
      />

      {showInfo ? (
        <section
          aria-label="Project summary"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-30 w-[520px] max-w-[calc(100vw-2rem)] rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-panel-pad shadow-[0_12px_36px_-8px_rgba(25,28,35,0.16)] flex flex-col gap-gutter-sm"
        >
          <div className="flex items-start justify-between gap-gutter-sm">
            <div className="min-w-0">
              <span className="font-mono text-mono-xs text-light-primary">
                {`info.md · Design #${viewMeta.designId}`}
              </span>
              <h2 className="font-headline text-title-md text-light-on-surface">{viewMeta.title}</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {`${viewMeta.author} · ${viewMeta.platform} · Updated ${viewMeta.updated}`}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close project summary"
              onClick={() => setShowInfo(false)}
              className="w-8 h-8 shrink-0 rounded-full hover:bg-light-surface-container-low text-light-on-surface-variant"
            >
              <Icon name="close" />
            </button>
          </div>
          <div className="flex items-center gap-gutter-sm">
            {viewMeta.sourceUrl ? (
              <a
                href={viewMeta.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-label text-label-sm text-light-primary hover:underline"
              >
                Open source page
              </a>
            ) : null}
            <button
              type="button"
              onClick={onNavigateFolders}
              className="font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface"
            >
              Back to folders
            </button>
          </div>
        </section>
      ) : null}

      <FolderExplorerCard
        meta={viewMeta}
        files={files}
        selectedIds={selectedIds}
        activeImageId={activeImageId}
        onSelectFile={handleSelectFile}
        onLoadInfoMdFile={handleLoadInfoMdFile}
        isLoadingFiles={isLoadingFiles}
        hasNextPage={hasMoreFiles}
        isFetchingNextPage={isLoadingMoreFiles}
        onLoadMore={onLoadMoreFiles}
      />

      <TransformToolsCard
        selectedCount={selectedCount}
        rotation={rotation}
        dragTogether={dragTogether}
        onRotate={handleRotate}
        onStepAxis={handleStepAxis}
        onResetRotation={() => setRotation(ORIGIN)}
        onToggleDragTogether={() => setDragTogether((value) => !value)}
        onAlign={handleAlign}
        onSpread={handleSpread}
      />

      <HintBar
        text={
          dragTogether
            ? 'Drag on canvas to move selected models together'
            : 'Drag to orbit · Scroll to zoom · React + Three.js'
        }
      />
    </div>
  )
}
