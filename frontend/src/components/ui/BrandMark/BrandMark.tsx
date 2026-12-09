import type { FC } from 'react'
import { Icon } from '../Icon'

/**
 * Product mark that opens every screen's top bar.
 *
 * Source: identical `inline-flex … w-6 h-6 rounded-full bg-light-primary` mark plus the
 * `MeshStudio` wordmark in all four screens, e.g. `stitch/stl_visualizer_workspace/code.html:221-223`.
 * It is the anchor back to the folder library.
 */
export interface BrandMarkProps {
  /** Route the mark links to. @default '/folders' */
  readonly href?: string
}

/** Cobalt circular glyph with the MeshStudio wordmark. */
export const BrandMark: FC<BrandMarkProps> = ({ href = '/folders' }) => (
  <a
    href={href}
    className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(25,28,35,0.08)] shrink-0 hover:border-light-primary transition-colors duration-state-change"
    aria-label="MeshStudio — go to project folders"
  >
    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-light-primary text-light-on-primary">
      <Icon name="deployed_code" className="text-[15px]" />
    </span>
    <span
      data-design-text-token="title-sm"
      className="font-headline text-title-sm text-light-on-surface pr-gutter-xs"
    >
      MeshStudio
    </span>
  </a>
)
