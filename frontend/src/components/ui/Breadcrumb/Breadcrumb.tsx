import type { FC, ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { cx } from '../../../lib/cx'
import { Icon } from '../Icon'

/** Route paths a breadcrumb step may point at. */
export type CrumbTarget = '/folders' | '/viewer' | '/assembly' | '/info'

/** One breadcrumb step. */
export interface Crumb {
  /** Target route, or `null` for the current page. */
  readonly to: CrumbTarget | null
  /** Visible text. */
  readonly label: string
  /** Leading Material Symbols ligature. @default undefined */
  readonly icon?: string
  /** Monospace type, used for `info.md`. @default false */
  readonly mono?: boolean
  /**
   * Makes the current step a button running this handler. The source marks the document crumb with a
   * `description` icon (`stitch/stl_visualizer_workspace/code.html:247`) while its `onToggleInfo`
   * handler is accepted but never wired (`:218`), leaving the info popover unreachable; this prop is
   * how the port supplies the missing trigger. @default undefined
   */
  readonly onActivate?: () => void
}

/**
 * Breadcrumb bar in a floating pill.
 *
 * Source: `data-component-id: 'breadcrumb-with-icon'` in
 * `stitch/stl_visualizer_workspace/code.html:225-251`, replicated in the other three screens. The
 * trailing item is the current page, carries `aria-current="page"`, and is never a link.
 *
 * The source points its steps at relative `.html` files that do not exist in this repo, so earlier
 * revisions of this port rendered non-current steps as inert `<span>`s. They are real links here.
 */
export interface BreadcrumbProps {
  readonly crumbs: readonly Crumb[]
}

/** Icon plus label, shared by every step treatment. */
function StepContent({ crumb, isCurrent }: { crumb: Crumb; isCurrent: boolean }): ReactNode {
  return (
    <>
      {crumb.icon ? (
        <Icon
          name={crumb.icon}
          className={cx('text-[15px]', isCurrent && 'text-light-primary shrink-0')}
        />
      ) : null}
      <span
        data-design-text-token="label-md"
        className={cx(
          'truncate',
          crumb.mono ? 'font-mono text-mono-xs' : 'font-label text-label-md',
        )}
      >
        {crumb.label}
      </span>
    </>
  )
}

const STEP_BASE =
  'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full min-w-0'

/** Horizontal path trail with chevrons between steps. */
export const Breadcrumb: FC<BreadcrumbProps> = ({ crumbs }) => (
  <nav
    aria-label="Breadcrumb"
    data-component-id="breadcrumb-with-icon"
    data-component-type="breadcrumb"
    data-component-variant="with-icon"
    className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(25,28,35,0.08)] min-w-0"
  >
    <ol className="flex items-center gap-gutter-xs">
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1
        const isCurrent = crumb.to === null || isLast
        const activateAsButton = isCurrent && Boolean(crumb.onActivate)

        return (
          <li
            key={`${crumb.label}-${index}`}
            aria-current={isCurrent ? 'page' : undefined}
            className={cx(
              'flex items-center gap-gutter-xs shrink-0 min-w-0',
              isCurrent && 'rounded-full bg-light-surface-container-low',
            )}
          >
            {activateAsButton ? (
              <button
                type="button"
                onClick={crumb.onActivate}
                aria-label={`Show details for ${crumb.label}`}
                className={cx(
                  STEP_BASE,
                  'bg-light-surface-container-low hover:bg-light-surface-container transition-colors duration-state-change',
                )}
              >
                <StepContent crumb={crumb} isCurrent />
              </button>
            ) : crumb.to && !isCurrent ? (
              <Link
                to={crumb.to}
                className={cx(
                  STEP_BASE,
                  'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change',
                )}
              >
                <StepContent crumb={crumb} isCurrent={false} />
              </Link>
            ) : (
              <span className={cx(STEP_BASE, isCurrent && 'bg-light-surface-container-low')}>
                <StepContent crumb={crumb} isCurrent />
              </span>
            )}
            {!isLast ? (
              <Icon name="chevron_right" className="text-[16px] text-light-on-surface-variant" />
            ) : null}
          </li>
        )
      })}
    </ol>
  </nav>
)
