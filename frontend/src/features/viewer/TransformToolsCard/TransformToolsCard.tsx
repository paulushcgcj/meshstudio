import type { FC } from 'react'
import { Chip } from '../../../components/ui/Chip'
import { Icon } from '../../../components/ui/Icon'
import { PanelRail } from '../../../components/ui/PanelRail'
import { SectionHeading } from '../../../components/ui/SectionHeading'
import { SliderRow } from '../../../components/ui/SliderRow'
import type { Vec3 } from '../../../data/types'

/**
 * Right rail: transform, linked-drag and placeholder tooling.
 *
 * Source: `TransformToolsCard` (`stitch/stl_visualizer_workspace/code.html:493-568`).
 * Rotation sliders, the `+90°` step row, the drag-together primary action, Align/Spread, and the
 * dashed "Future tools" cards are all reproduced with their `slider-continuous` and `button-primary`
 * component markers.
 */
export interface TransformToolsCardProps {
  readonly selectedCount: number
  readonly rotation: Readonly<Vec3>
  readonly dragTogether: boolean
  readonly onRotate: (axis: keyof Vec3, value: number) => void
  /** Steps an axis by `delta`, wrapping past ±180 the way the source does (`:652`). */
  readonly onStepAxis: (axis: keyof Vec3, delta: number) => void
  readonly onResetRotation: () => void
  readonly onToggleDragTogether: () => void
  readonly onAlign: () => void
  readonly onSpread: () => void
}

const AXES: readonly { key: keyof Vec3; label: string }[] = [
  { key: 'x', label: 'Pitch (X)' },
  { key: 'y', label: 'Yaw (Y)' },
  { key: 'z', label: 'Roll (Z)' },
]

/** Placeholders advertised by the source as un-built tooling (`:552-564`). */
const FUTURE_TOOLS: readonly { icon: string; title: string; desc: string }[] = [
  { icon: 'straighten', title: 'Caliper measure', desc: 'Point-to-point distance' },
  { icon: 'layers', title: 'Cross-section slice', desc: 'Inspect internal walls' },
]

/** Floating transform inspector for the selected models. */
export const TransformToolsCard: FC<TransformToolsCardProps> = ({
  selectedCount,
  rotation,
  dragTogether,
  onRotate,
  onStepAxis,
  onResetRotation,
  onToggleDragTogether,
  onAlign,
  onSpread,
}) => (
  <PanelRail ariaLabel="Model transform and tools" side="right" variant="action">
    <div className="flex items-center justify-between gap-gutter-sm">
      <h2
        data-design-text-token="title-md"
        className="font-headline text-title-md text-light-on-surface"
      >
        Transform
      </h2>
      <Chip>{`${selectedCount} ${selectedCount === 1 ? 'STL' : 'STLs'}`}</Chip>
    </div>

    <section className="flex flex-col gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
      <SectionHeading
        title="Rotate model"
        action={
          <button
            type="button"
            onClick={onResetRotation}
            className="font-label text-label-sm text-light-primary hover:underline"
          >
            Reset
          </button>
        }
      />
      {AXES.map((axis) => (
        <SliderRow
          key={axis.key}
          label={axis.label}
          value={rotation[axis.key]}
          min={-180}
          max={180}
          step={1}
          displayValue={`${rotation[axis.key]}°`}
          ariaValueText={`${rotation[axis.key]} degrees`}
          onChange={(value) => onRotate(axis.key, value)}
        />
      ))}
      <div className="grid grid-cols-3 gap-gutter-xs">
        {AXES.map((axis) => (
          <button
            key={`step-${axis.key}`}
            type="button"
            onClick={() => onStepAxis(axis.key, 90)}
            className="px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low hover:bg-light-surface-container text-light-on-surface font-mono text-mono-xs transition-colors duration-state-change"
          >
            {`+90° ${axis.key.toUpperCase()}`}
          </button>
        ))}
      </div>
    </section>

    <section className="flex flex-col gap-gutter-sm pb-gutter-md border-b border-light-outline-variant">
      <SectionHeading
        title="Drag together"
        action={<Chip tone="tertiary">{dragTogether ? 'Dragging' : 'Ready'}</Chip>}
      />
      <p className="font-body text-body-sm text-light-on-surface-variant">
        {`${selectedCount} models selected. Toggle linked drag to move them together on the plate.`}
      </p>
      <button
        type="button"
        data-component-id="button-primary"
        data-component-type="button"
        data-component-variant="primary"
        onClick={onToggleDragTogether}
        aria-pressed={dragTogether}
        className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change"
      >
        <Icon name="drag_pan" className="text-[18px]" />
        <span data-design-text-token="label-lg">
          {dragTogether ? 'Dragging linked (Click to orbit)' : 'Drag models together'}
        </span>
      </button>
      <div className="grid grid-cols-2 gap-gutter-xs">
        <button
          type="button"
          onClick={onAlign}
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container text-light-on-surface font-label text-label-sm transition-colors duration-state-change"
        >
          <Icon name="align_horizontal_center" className="text-[15px]" />
          Align
        </button>
        <button
          type="button"
          onClick={onSpread}
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container text-light-on-surface font-label text-label-sm transition-colors duration-state-change"
        >
          <Icon name="restart_alt" className="text-[15px]" />
          Spread
        </button>
      </div>
    </section>

    <section className="flex flex-col gap-gutter-sm">
      <SectionHeading
        title="Future tools"
        action={<span className="font-mono text-mono-xs text-light-on-surface-variant">Extensible</span>}
      />
      {FUTURE_TOOLS.map((tool) => (
        <div
          key={tool.title}
          className="rounded-md bg-light-surface-container-low border border-dashed border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm"
        >
          <div className="flex items-center gap-gutter-sm">
            <Icon name={tool.icon} className="text-[18px] text-light-on-surface-variant" />
            <div>
              <p className="font-label text-label-md text-light-on-surface">{tool.title}</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">{tool.desc}</p>
            </div>
          </div>
          <span className="font-label text-label-sm text-light-on-surface-variant">Soon</span>
        </div>
      ))}
    </section>
  </PanelRail>
)
