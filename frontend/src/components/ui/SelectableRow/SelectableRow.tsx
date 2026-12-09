import type { FC } from 'react'
import { cx } from '../../../lib/cx'
import { Icon } from '../Icon'

/**
 * Two-line selectable row for scene objects.
 *
 * Source: `data-component-id: 'list-two-line'` items in
 * `stitch/stl_visualizer_workspace/code.html:456-474` and
 * `stitch/multi_model_assembly_alignment_studio/code.html:452-467`. Both render a leading glyph, a
 * name, a monospace metric line, and a trailing state glyph.
 *
 * The source uses a `check_box` / `check_box_outline_blank` glyph pair to imply a checkbox without
 * exposing the role. This version declares `role="checkbox"` with `aria-checked` so the state is
 * announced, keeping the glyphs as the visual layer.
 */
export interface SelectableRowProps {
  /** Primary line — a filename or part name. */
  readonly title: string
  /** Secondary monospace line, e.g. `34,820 tris · 1.0 MB`. */
  readonly detail: string
  /** Leading glyph. @default 'view_in_ar' */
  readonly leadingIcon?: string
  /** Whether the row reads as active (filled surface + cobalt border). @default false */
  readonly selected?: boolean
  /** Trailing glyph when selected. @default 'check_box' */
  readonly checkedIcon?: string
  /** Trailing glyph when not selected. @default 'check_box_outline_blank' */
  readonly uncheckedIcon?: string
  readonly onSelect: () => void
}

/** Selectable list item with a name, a metric line and a trailing state glyph. */
export const SelectableRow: FC<SelectableRowProps> = ({
  title,
  detail,
  leadingIcon = 'view_in_ar',
  selected = false,
  checkedIcon = 'check_box',
  uncheckedIcon = 'check_box_outline_blank',
  onSelect,
}) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={selected}
    onClick={onSelect}
    className={cx(
      'w-full flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded text-left',
      'transition-colors duration-state-change border',
      selected
        ? 'bg-light-surface-container-low border-light-primary'
        : 'bg-light-surface-container-lowest border-transparent hover:bg-light-surface-container-low',
    )}
  >
    <span className="flex items-center gap-gutter-sm min-w-0">
      <Icon
        name={leadingIcon}
        className={cx('text-[18px]', selected ? 'text-light-primary' : 'text-light-on-surface-variant')}
      />
      <span className="flex flex-col min-w-0">
        <span
          data-design-text-token="label-lg"
          className="font-label text-label-lg text-light-on-surface truncate"
        >
          {title}
        </span>
        <span
          data-design-text-token="mono-xs"
          className="font-mono text-mono-xs text-light-on-surface-variant tabular-nums"
        >
          {detail}
        </span>
      </span>
    </span>
    <Icon
      name={selected ? checkedIcon : uncheckedIcon}
      className={cx('text-[18px]', selected ? 'text-light-primary' : 'text-light-on-surface-variant')}
    />
  </button>
)
