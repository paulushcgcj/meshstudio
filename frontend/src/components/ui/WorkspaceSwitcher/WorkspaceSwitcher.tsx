import type { FC } from 'react'
import { Link } from '@tanstack/react-router'
import { cx } from '../../../lib/cx'
import { Icon } from '../Icon'

/** Screen identifiers offered by the workspace switcher. */
export type WorkspaceScreen = 'viewer' | 'assembly' | 'info'

/**
 * Cross-screen switcher.
 *
 * Source: the three-pill group in `stitch/stl_visualizer_workspace/code.html:252-271`,
 * `stitch/multi_model_assembly_alignment_studio/code.html:370-400` and
 * `stitch/metadata_info_panel_view/code.html:439-458`. All three screens carry the same control with
 * a different active pill.
 *
 * The source links to relative `.html` paths that do not exist in this repo, so each entry becomes a
 * typed router `Link` carrying the active project id as a search param (plan decision D-011). The
 * three links are written out rather than generated from a table so route types stay checked.
 */
export interface WorkspaceSwitcherProps {
  /** Screen currently rendered. */
  readonly active: WorkspaceScreen
  /** Root-relative project address the target screens should open. */
  readonly projectAddress: string
}

const tabClass = (isActive: boolean, mono: boolean): string =>
  cx(
    'inline-flex items-center gap-gutter-xs px-gutter-sm py-1 rounded-full transition-colors duration-state-change',
    mono ? 'font-mono text-mono-xs' : 'font-label text-label-md',
    isActive
      ? 'bg-light-primary text-light-on-primary'
      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface',
  )

/** Pill row linking the viewer, assembly studio and metadata screens for one project. */
export const WorkspaceSwitcher: FC<WorkspaceSwitcherProps> = ({ active, projectAddress }) => {
  const search = { project: projectAddress }

  return (
    <nav
      aria-label="Workspace views"
      className="inline-flex items-center gap-gutter-xs p-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(25,28,35,0.08)] shrink-0"
    >
      <Link
        to="/viewer"
        search={search}
        aria-current={active === 'viewer' ? 'page' : undefined}
        className={tabClass(active === 'viewer', false)}
      >
        <Icon name="view_in_ar" className="text-[15px]" />
        <span>3D Viewer</span>
      </Link>
      <Link
        to="/assembly"
        search={search}
        aria-current={active === 'assembly' ? 'page' : undefined}
        className={tabClass(active === 'assembly', false)}
      >
        <Icon name="view_quilt" className="text-[15px]" />
        <span>Assembly Studio</span>
      </Link>
      <Link
        to="/info"
        search={search}
        aria-current={active === 'info' ? 'page' : undefined}
        className={tabClass(active === 'info', true)}
      >
        <Icon
          name="info"
          className={cx('text-[15px]', active !== 'info' && 'text-light-primary')}
        />
        <span>info.md</span>
      </Link>
    </nav>
  )
}
