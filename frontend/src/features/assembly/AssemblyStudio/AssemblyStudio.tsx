import type { FC } from 'react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { HintBar } from '../../../components/ui/HintBar'
import { Icon } from '../../../components/ui/Icon'
import { PanelRail } from '../../../components/ui/PanelRail'
import { SectionHeading } from '../../../components/ui/SectionHeading'
import { SelectableRow } from '../../../components/ui/SelectableRow'
import { SliderRow } from '../../../components/ui/SliderRow'
import { Chip } from '../../../components/ui/Chip'
import { WorkspaceTopBar } from '../../../components/chrome/WorkspaceTopBar'
import type { Crumb } from '../../../components/ui/Breadcrumb'
import { AssemblyViewport } from '../AssemblyViewport'
import { CanvasErrorBoundary } from '../../../components/chrome/CanvasErrorBoundary'
import type { ArrangementMode, AssemblyPart, PartPlacement, ProjectMeta } from '../../../data/types'
import { MM_PER_SCENE_UNIT } from '../../../data/types'

/**
 * Multi-Model Assembly & Alignment Studio.
 *
 * Source: `App` in `stitch/multi_model_assembly_alignment_studio/code.html:327-547`, which inlines
 * the parts rail (419), the alignment rail (471) and the precision sliders (519). Split into a screen
 * plus `AssemblyViewport` so the scene and the chrome can be reasoned about separately.
 *
 * Behaviour ported: three arrangement presets, 6-way edge/centre alignment applied to the selection
 * only, ground-to-plate, group yaw, and linked drag that releases orbit.
 *
 * Deliberate completion: the source renders a `Snap 5 mm` / `Free move` toggle (403) but never reads
 * `snapEnabled` when it applies an action (506) — the control is inert. Here it snaps the dragged
 * position to the plate grid, which is what its label promises. Tracked in the parity ledger.
 */
export interface AssemblyStudioProps {
  /** Root-relative library path used for workspace navigation links. */
  readonly address?: string
  readonly meta: ProjectMeta
  readonly parts: readonly AssemblyPart[]
  readonly snapMm: number
  readonly initialXYCompensationMm: number
  readonly isLoading?: boolean
  readonly hasMoreFiles?: boolean
  readonly isLoadingMoreFiles?: boolean
  readonly onLoadMoreFiles?: () => void
}

const DRAG_SCALE = 0.012

/** Six edge/centre targets plus ground, copied from `code.html:496-502` and `:513-517`. */
const ALIGN_ACTIONS: readonly {
  id: string
  label: string
  icon: string
  axis: 'x' | 'z'
  value: number
}[] = [
  { id: 'left', label: 'Left', icon: 'align_horizontal_left', axis: 'x', value: -0.75 },
  { id: 'center-x', label: 'Center X', icon: 'align_horizontal_center', axis: 'x', value: 0 },
  { id: 'right', label: 'Right', icon: 'align_horizontal_right', axis: 'x', value: 0.75 },
  { id: 'front', label: 'Front', icon: 'vertical_align_bottom', axis: 'z', value: 1.12 },
  { id: 'center-z', label: 'Center Z', icon: 'align_vertical_center', axis: 'z', value: 0 },
  { id: 'back', label: 'Back', icon: 'vertical_align_top', axis: 'z', value: -1.12 },
]

const PRESETS: readonly { id: ArrangementMode; label: string }[] = [
  { id: 'assembled', label: 'Assemble' },
  { id: 'diagonal', label: '45° Plate' },
  { id: 'exploded', label: 'Explode' },
]

/** Plate-arrangement workspace for a project's parts. */
export const AssemblyStudio: FC<AssemblyStudioProps> = ({
  address,
  meta,
  parts,
  snapMm,
  initialXYCompensationMm,
  isLoading = false,
  hasMoreFiles = false,
  isLoadingMoreFiles = false,
  onLoadMoreFiles,
}) => {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(parts.filter((part) => part.initiallySelected).map((part) => part.id)),
  )
  const [placements, setPlacements] = useState<Readonly<Record<string, PartPlacement>>>(() =>
    Object.fromEntries(
      parts.map((part) => [part.id, part.arrangements.assembled] as [string, PartPlacement]),
    ),
  )
  const [dragTogether, setDragTogether] = useState(false)
  const [snapEnabled, setSnapEnabled] = useState(true)
  const [groupYaw, setGroupYaw] = useState(0)
  const [xyComp, setXyComp] = useState(initialXYCompensationMm)
  const [resetSignal, setResetSignal] = useState(0)

  const draggingRef = useRef(false)
  const lastPointRef = useRef({ x: 0, y: 0 })

  /** Scene-unit grid step matching the declared plate snap. */
  const snapUnits = snapMm / MM_PER_SCENE_UNIT

  const allSelected = parts.length > 0 && parts.every((part) => selectedIds.has(part.id))

  const selectedCount = useMemo(
    () => parts.filter((part) => selectedIds.has(part.id)).length,
    [parts, selectedIds],
  )

  const applyPreset = useCallback(
    (mode: ArrangementMode) => {
      setPlacements((prev) => {
        const next = { ...prev }
        for (const part of parts) next[part.id] = part.arrangements[mode]
        return next
      })
      // Source couples the diagonal preset to a 45° plate yaw (`code.html:339-342`).
      setGroupYaw(mode === 'diagonal' ? 45 : 0)
    },
    [parts],
  )

  const alignSelection = useCallback(
    (axis: 'x' | 'y' | 'z', value: number) => {
      setPlacements((prev) => {
        const next = { ...prev }
        for (const part of parts) {
          if (!selectedIds.has(part.id)) continue
          const current = next[part.id] ?? part.arrangements.assembled
          next[part.id] = {
            ...current,
            position: { ...current.position, [axis]: value },
          }
        }
        return next
      })
    },
    [parts, selectedIds],
  )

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

      setPlacements((prev) => {
        const next = { ...prev }
        for (const part of parts) {
          if (!selectedIds.has(part.id)) continue
          const current = next[part.id] ?? part.arrangements.assembled
          const moved = {
            x: current.position.x + dx,
            y: current.position.y,
            z: current.position.z + dz,
          }
          next[part.id] = {
            ...current,
            position: snapEnabled
              ? {
                  x: Math.round(moved.x / snapUnits) * snapUnits,
                  y: moved.y,
                  z: Math.round(moved.z / snapUnits) * snapUnits,
                }
              : moved,
          }
        }
        return next
      })
    },
    [parts, selectedIds, snapEnabled, snapUnits],
  )

  const handleDragEnd = useCallback(() => {
    draggingRef.current = false
  }, [])

  const crumbs: readonly Crumb[] = [
    { to: '/folders', label: meta.domain, icon: 'folder_open' },
    { to: '/folders', label: meta.platform },
    { to: null, label: meta.title, icon: 'view_quilt' },
  ]

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-light-surface stitch-dot-grid">
      <main className="absolute inset-0 z-0" aria-label="Assembly build plate canvas">
        <CanvasErrorBoundary label="Assembly build plate canvas">
          <AssemblyViewport
            parts={parts}
            placements={placements}
            groupYaw={groupYaw}
            dragTogether={dragTogether}
            resetSignal={resetSignal}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
          />
        </CanvasErrorBoundary>
      </main>

      <WorkspaceTopBar
        crumbs={crumbs}
        projectAddress={address ?? meta.title}
        activeScreen="assembly"
        tools={
          <>
            <button
              type="button"
              onClick={() => setSnapEnabled((value) => !value)}
              aria-pressed={snapEnabled}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low text-light-primary transition-colors duration-state-change"
            >
              <Icon name="grid_4x4" />
              <span className="font-label text-label-md">{snapEnabled ? 'Snap 5 mm' : 'Free move'}</span>
            </button>
            <div className="w-px h-4 bg-light-outline-variant" aria-hidden="true" />
            <button
              type="button"
              data-component-id="button-icon"
              data-component-type="button"
              data-component-variant="icon"
              aria-label="Reset camera view"
              onClick={() => setResetSignal((signal) => signal + 1)}
              className="inline-flex items-center justify-center w-8 h-8 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low"
            >
              <Icon name="center_focus_strong" className="text-[18px]" />
            </button>
          </>
        }
      />

      <PanelRail ariaLabel="Assembly parts">
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="min-w-0">
            <h1 className="font-headline text-title-md text-light-on-surface">Assembly Parts</h1>
            <p className="font-mono text-mono-xs text-light-on-surface-variant mt-0.5">
              {`${parts.length > 0 ? '256 × 256 mm' : '—'} build plate`}
            </p>
          </div>
          <Chip>{isLoading ? 'Loading…' : `${selectedCount} selected`}</Chip>
        </div>

        <div className="rounded bg-light-surface-container-low p-gutter-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant px-gutter-xs">
            Arrangement presets
          </span>
          <div className="grid grid-cols-3 gap-gutter-xs">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className="px-gutter-xs py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant hover:bg-light-surface-container font-label text-label-sm text-light-on-surface transition-colors duration-state-change"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">Scene objects</span>
          <button
            type="button"
            onClick={() =>
              setSelectedIds(allSelected ? new Set<string>() : new Set(parts.map((part) => part.id)))
            }
            className="font-label text-label-sm text-light-primary hover:underline"
          >
            {allSelected ? 'Clear selection' : 'Select all'}
          </button>
        </div>

        <ul
          id="assembly-part-list"
          data-component-id="list-two-line"
          data-component-type="list"
          data-component-variant="two-line"
          className="flex-1 overflow-y-auto panel-scroll flex flex-col gap-gutter-xs pr-0.5"
        >
          {isLoading && parts.length === 0 ? (
            <li
              role="status"
              aria-live="polite"
              className="px-gutter-md py-gutter-lg rounded bg-light-surface-container-low border border-light-outline-variant flex items-center gap-gutter-sm text-light-on-surface-variant"
            >
              <Icon name="hourglass_top" className="text-[18px] text-light-primary" />
              <span className="font-body text-body-sm">Loading parts…</span>
            </li>
          ) : null}
          {parts.map((part) => {
            const selected = selectedIds.has(part.id)
            const placement = placements[part.id] ?? part.arrangements.assembled

            return (
              <li key={part.id}>
                <SelectableRow
                  title={part.name}
                  detail={`X:${Math.round(placement.position.x * MM_PER_SCENE_UNIT)} Z:${Math.round(placement.position.z * MM_PER_SCENE_UNIT)} mm`}
                  leadingIcon="deployed_code"
                  selected={selected}
                  onSelect={() =>
                    setSelectedIds((prev) => {
                      const next = new Set(prev)
                      if (next.has(part.id)) next.delete(part.id)
                      else next.add(part.id)
                      return next
                    })
                  }
                />
              </li>
            )
          })}
        </ul>
        {hasMoreFiles ? (
          <div className="pt-gutter-xs">
            <button
              type="button"
              onClick={onLoadMoreFiles}
              disabled={isLoadingMoreFiles || !onLoadMoreFiles}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container transition-colors duration-state-change disabled:opacity-50"
            >
              <Icon
                name={isLoadingMoreFiles ? 'progress_activity' : 'expand_more'}
                className="text-[16px] text-light-primary"
              />
              <span className="font-label text-label-md">
                {isLoadingMoreFiles ? 'Loading more…' : 'Load more files'}
              </span>
            </button>
          </div>
        ) : null}
      </PanelRail>

      <PanelRail ariaLabel="Alignment controls" side="right" variant="action">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-title-md text-light-on-surface">Alignment</h2>
          <Chip tone="tertiary">{dragTogether ? 'Active' : 'Linked'}</Chip>
        </div>

        <button
          type="button"
          data-component-id="button-primary"
          data-component-type="button"
          data-component-variant="primary"
          onClick={() => setDragTogether((value) => !value)}
          aria-pressed={dragTogether}
          className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change"
        >
          <Icon name="drag_pan" className="text-[18px]" />
          <span data-design-text-token="label-lg">
            {dragTogether ? 'Dragging linked (Click to orbit)' : 'Drag selected together'}
          </span>
        </button>

        <section className="flex flex-col gap-gutter-sm pb-gutter-md border-b border-light-outline-variant">
          <SectionHeading title="Align selection" />
          <div className="grid grid-cols-3 gap-gutter-xs">
            {ALIGN_ACTIONS.map((action) => (
              <button
                key={action.id}
                type="button"
                disabled={selectedCount === 0}
                onClick={() => alignSelection(action.axis, action.value)}
                className="inline-flex flex-col items-center gap-0.5 px-gutter-xs py-gutter-sm rounded bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change"
              >
                <Icon name={action.icon} className="text-[17px] text-light-primary" />
                <span className="font-label text-label-sm">{action.label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={() => alignSelection('y', 0)}
            className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container text-light-on-surface font-label text-label-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change"
          >
            <Icon name="download" className="text-[16px] text-light-primary" />
            Ground to build plate (Z=0)
          </button>
        </section>

        <section className="flex flex-col gap-gutter-md">
          <SectionHeading
            title="Precision & fit"
            action={<span className="font-mono text-mono-xs text-light-on-surface-variant">Bambu Studio</span>}
          />
          <SliderRow
            label="Plate rotation (Yaw)"
            value={groupYaw}
            min={-180}
            max={180}
            step={5}
            displayValue={`${groupYaw}°`}
            ariaValueText={`${groupYaw} degrees`}
            onChange={setGroupYaw}
          />
          <SliderRow
            label="X-Y contour comp."
            value={xyComp}
            min={-0.3}
            max={0.3}
            step={0.02}
            displayValue={`${xyComp >= 0 ? '+' : ''}${xyComp.toFixed(2)} mm`}
            ariaValueText={`${xyComp.toFixed(2)} millimetres`}
            onChange={setXyComp}
          />
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Contour compensation is a slicer export value; it does not change the on-plate geometry.
          </p>
        </section>
      </PanelRail>

      <HintBar text="256 × 256 mm plate active · React + Three.js" />
    </div>
  )
}
