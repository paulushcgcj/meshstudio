import type { FC, ReactNode } from 'react'
import { cx } from '../../../lib/cx'

/**
 * Compact status/count chip.
 *
 * Source: the `mono-xs px-gutter-sm py-0.5 rounded-full` spans in
 * `stitch/stl_visualizer_workspace/code.html:437` (neutral), `:503` (secondary) and
 * `:528` (tertiary), plus `stitch/multi_model_assembly_alignment_studio/code.html:431`.
 * The three treatments differ only in background/foreground token pair.
 */
export interface ChipProps {
  /** Token pair to colour the chip. @default 'secondary' */
  readonly tone?: 'neutral' | 'secondary' | 'tertiary'
  readonly children: ReactNode
}

const TONE_CLASS: Readonly<Record<NonNullable<ChipProps['tone']>, string>> = {
  neutral: 'bg-light-surface-container-low text-light-on-surface-variant',
  secondary: 'bg-light-secondary-container text-light-on-secondary-container',
  tertiary: 'bg-light-tertiary-container text-light-on-tertiary-container',
}

/** Read-only monospace pill for counts and states. */
export const Chip: FC<ChipProps> = ({ tone = 'secondary', children }) => (
  <span
    data-design-text-token="mono-xs"
    className={cx(
      'font-mono text-mono-xs px-gutter-sm py-0.5 rounded-full tabular-nums shrink-0',
      TONE_CLASS[tone],
    )}
  >
    {children}
  </span>
)
