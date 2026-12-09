import type { FC } from 'react'
import { useId } from 'react'

/**
 * Continuous range control with a live monospace value.
 *
 * Source: `data-component-id: 'slider-continuous'` labels in
 * `stitch/stl_visualizer_workspace/code.html:514-520` and
 * `stitch/multi_model_assembly_alignment_studio/code.html:524-537`.
 *
 * The source wraps a bare `<input type="range">` in a `<label>`, which gives the slider no
 * reliable accessible name for every AT. This version binds `id`/`htmlFor` explicitly while
 * keeping the same visual structure and classes.
 */
export interface SliderRowProps {
  /** Visible field name. */
  readonly label: string
  readonly value: number
  readonly min: number
  readonly max: number
  /** Increment. @default 1 */
  readonly step?: number
  /** Formatted value shown at the right of the label row (caller includes the unit). */
  readonly displayValue: string
  /** Called with the parsed numeric value on every input. */
  readonly onChange: (value: number) => void
  /** Hints the slider to a stepped control for screen readers. @default undefined */
  readonly ariaValueText?: string
}

/** Labelled range input with a right-aligned monospace readout. */
export const SliderRow: FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  onChange,
  ariaValueText,
}) => {
  const inputId = useId()

  return (
    <label
      htmlFor={inputId}
      data-component-id="slider-continuous"
      data-component-type="slider"
      data-component-variant="continuous"
      className="flex flex-col gap-gutter-xs"
    >
      <span className="flex items-center justify-between">
        <span className="font-label text-label-md text-light-on-surface">{label}</span>
        <span
          data-design-text-token="mono-sm"
          className="font-mono text-mono-sm text-light-primary tabular-nums"
        >
          {displayValue}
        </span>
      </span>
      <input
        id={inputId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={ariaValueText}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full h-1.5 rounded-full bg-light-surface-container-high accent-light-primary cursor-pointer"
      />
    </label>
  )
}
