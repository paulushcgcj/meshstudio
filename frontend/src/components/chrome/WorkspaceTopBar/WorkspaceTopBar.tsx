import type { FC, ReactNode } from 'react'
import { BrandMark } from '../../ui/BrandMark'
import { Breadcrumb, type Crumb } from '../../ui/Breadcrumb'
import { WorkspaceSwitcher, type WorkspaceScreen } from '../../ui/WorkspaceSwitcher'

/**
 * Fixed top chrome shared by the three project-scoped screens.
 *
 * Source: `TopBreadcrumbBar` (`stitch/stl_visualizer_workspace/code.html:218-294`) and its near-clones
 * in the assembly (`code.html:348-418`) and metadata (`code.html:411-464`) screens. All three render
 * brand → breadcrumb → view switcher on the left and a screen-specific tool cluster on the right, so
 * the differing part is passed in as `tools`.
 *
 * The bar is pointer-transparent apart from its contents, matching `pointer-events-none` on the header
 * with `pointer-events-auto` on each cluster (`:219`, `:220`, `:273`) so orbit still works when the
 * pointer is over the gap between clusters.
 */
export interface WorkspaceTopBarProps {
  readonly crumbs: readonly Crumb[]
  /** Project passed to the view switcher links. */
  readonly projectAddress: string
  /** Which switcher pill reads as current. */
  readonly activeScreen: WorkspaceScreen
  /** Screen-specific controls rendered on the right. */
  readonly tools?: ReactNode
}

/** Floating breadcrumb bar with the view switcher and per-screen tools. */
export const WorkspaceTopBar: FC<WorkspaceTopBarProps> = ({
  crumbs,
  projectAddress,
  activeScreen,
  tools,
}) => (
  <header className="fixed top-viewport-inset left-viewport-inset right-viewport-inset z-30 flex items-center justify-between gap-gutter-md pointer-events-none">
    <div className="flex items-center gap-gutter-sm pointer-events-auto min-w-0">
      <BrandMark />
      <Breadcrumb crumbs={crumbs} />
      <WorkspaceSwitcher active={activeScreen} projectAddress={projectAddress} />
    </div>
    {tools ? (
      <div className="pointer-events-auto inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(25,28,35,0.08)] shrink-0">
        {tools}
      </div>
    ) : null}
  </header>
)
