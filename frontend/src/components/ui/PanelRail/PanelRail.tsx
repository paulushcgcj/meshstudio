import type { FC, ReactNode } from 'react'
import { cx } from '../../../lib/cx'

/**
 * Floating inspector rail: a fixed-position column that lets pointer events fall through to the
 * canvas except over the card itself.
 *
 * Source: the `aside` + `article` pair repeated across
 * `stitch/stl_visualizer_workspace/code.html:425-430` (`card-elevated`) and
 * `:494-499` (`card-action`). The only difference between the two variants is that `card-action`
 * scrolls its own content.
 */
export interface PanelRailProps {
  /** Which viewport edge the rail is anchored to. @default 'left' */
  readonly side?: 'left' | 'right'
  /** Card treatment: static panel, or one that scrolls its own overflow. @default 'elevated' */
  readonly variant?: 'elevated' | 'action'
  /** Accessible name describing the rail's contents. */
  readonly ariaLabel: string
  readonly children: ReactNode
}

/** Anchored column hosting a floating panel card above the 3D canvas. */
export const PanelRail: FC<PanelRailProps> = ({
  side = 'left',
  variant = 'elevated',
  ariaLabel,
  children,
}) => (
  <aside
    aria-label={ariaLabel}
    className={cx(
      'fixed top-20 bottom-viewport-inset z-20 w-72 flex flex-col pointer-events-none',
      side === 'left' ? 'left-viewport-inset' : 'right-viewport-inset',
    )}
  >
    <article
      data-component-id={variant === 'action' ? 'card-action' : 'card-elevated'}
      data-component-type="card"
      data-component-variant={variant}
      className={cx(
        'pointer-events-auto max-h-full rounded-lg bg-light-surface-container-lowest',
        'border border-light-outline-variant p-panel-pad flex flex-col gap-gutter-md',
        'shadow-[0_8px_24px_-4px_rgba(25,28,35,0.08),0_2px_6px_-1px_rgba(25,28,35,0.04)]',
        variant === 'action' && 'overflow-y-auto panel-scroll',
      )}
    >
      {children}
    </article>
  </aside>
)
