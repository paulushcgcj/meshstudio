import type { FC } from 'react'
import { cx } from '../../../lib/cx'
import { Icon } from '../Icon'

/** One choice in a {@link PillToggleGroup}. */
export interface ToggleOption {
  /** Stable value reported through `onChange`. */
  readonly value: string
  /** Visible label. */
  readonly label: string
  /** Material Symbols ligature shown before the label. @default undefined */
  readonly icon?: string
  /** Accessible name override when the label is not self-describing. @default undefined */
  readonly ariaLabel?: string
}

/**
 * Segmented pill control used for mutually exclusive modes.
 *
 * Source: the `p-1 rounded-full` switchers in `stitch/stl_visualizer_workspace/code.html:252-271`
 * (view switcher), `stitch/project_folders_directory/code.html:380-393` (grid/list) and
 * `stitch/metadata_info_panel_view/code.html:460-463` (parsed/raw).
 *
 * The source renders these as a set of unrelated buttons; this version exposes them as a real
 * radio group so the selected mode is announced, without changing the visual treatment.
 */
export interface PillToggleGroupProps {
  /** Accessible name for the whole control. */
  readonly ariaLabel: string
  readonly options: readonly ToggleOption[]
  readonly value: string
  readonly onChange: (value: string) => void
  /** Monospace type for code-flavoured options such as `info.md`. @default false */
  readonly mono?: boolean
}

/** Rounded segmented switcher with an active cobalt pill. */
export const PillToggleGroup: FC<PillToggleGroupProps> = ({
  ariaLabel,
  options,
  value,
  onChange,
  mono = false,
}) => (
  <div
    role="group"
    aria-label={ariaLabel}
    className="inline-flex items-center gap-gutter-xs p-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(25,28,35,0.08)] shrink-0"
  >
    {options.map((option) => {
      const active = option.value === value
      return (
        <button
          key={option.value}
          type="button"
          aria-pressed={active}
          aria-label={option.ariaLabel}
          onClick={() => onChange(option.value)}
          className={cx(
            'inline-flex items-center gap-gutter-xs px-gutter-sm py-1 rounded-full transition-colors duration-state-change',
            mono ? 'font-mono text-mono-xs' : 'font-label text-label-md',
            active
              ? 'bg-light-primary text-light-on-primary'
              : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface',
          )}
        >
          {option.icon ? <Icon name={option.icon} className="text-[15px]" /> : null}
          <span>{option.label}</span>
        </button>
      )
    })}
  </div>
)
