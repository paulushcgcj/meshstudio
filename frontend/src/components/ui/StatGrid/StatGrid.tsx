import type { FC } from 'react'
import { cx } from '../../../lib/cx'

/** One label/value cell inside a {@link StatGrid}. */
export interface Stat {
  /** Small uppercase-ish field name. */
  readonly label: string
  /** Monospace value; callers format units (`mm`, `MB`, `deg`) before passing it in. */
  readonly value: string
  /** Align the value to the end of its cell. @default false */
  readonly alignEnd?: boolean
}

/**
 * Tonal nested stats block.
 *
 * Source: `stitch/stl_visualizer_workspace/code.html:439-444` (folder metadata) and
 * `stitch/project_folders_directory/code.html:532-536` (project card). Both use a
 * `surface-container-low` fill rather than a border, per the Elevation section of
 * `stitch/meshlab_canvas_design_system.md:188`.
 */
export interface StatGridProps {
  readonly stats: readonly Stat[]
  /** Column count. @default 2 */
  readonly columns?: 2 | 3
  /** Extra classes for the grid container. @default '' */
  readonly className?: string
}

/** Nested read-only metadata grid using tonal stepping instead of borders. */
export const StatGrid: FC<StatGridProps> = ({ stats, columns = 2, className = '' }) => (
  <div
    className={cx(
      'rounded bg-light-surface-container-low p-gutter-sm grid gap-gutter-sm',
      columns === 3 ? 'grid-cols-3' : 'grid-cols-2',
      className,
    )}
  >
    {stats.map((stat) => (
      <div key={stat.label} className="flex flex-col">
        <span className="font-label text-label-sm text-light-on-surface-variant">{stat.label}</span>
        <span
          className={cx(
            'font-mono text-mono-sm text-light-on-surface tabular-nums break-words',
            stat.alignEnd && 'text-right',
          )}
        >
          {stat.value}
        </span>
      </div>
    ))}
  </div>
)
