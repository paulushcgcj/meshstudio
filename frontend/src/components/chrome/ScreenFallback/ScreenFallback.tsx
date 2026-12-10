import type { FC } from 'react'
import { Link } from '@tanstack/react-router'
import { Icon } from '../../ui/Icon'

/**
 * Pending and error states for a screen whose data comes from the repository seam.
 *
 * The Stitch screens never rendered these — they assume data exists. A real app must not flash an
 * empty canvas or throw on a missing project, so every screen uses this one component.
 */
export interface ScreenFallbackProps {
  readonly state: 'pending' | 'error'
  /** Human-readable problem, shown only for `error`. */
  readonly message?: string
  /** Route to offer when the data cannot be recovered, e.g. an unknown project id. @default undefined */
  readonly backHref?: '/' | '/folders'
}

/** Centred panel reporting a loading or failed data state. */
export const ScreenFallback: FC<ScreenFallbackProps> = ({ state, message, backHref }) => (
  <div className="min-h-screen w-full bg-light-surface stitch-dot-grid flex items-center justify-center p-gutter-xl">
    <div
      role={state === 'error' ? 'alert' : 'status'}
      aria-live={state === 'error' ? undefined : 'polite'}
      className="w-full max-w-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl flex flex-col gap-gutter-md shadow-[0_8px_24px_-4px_rgba(25,28,35,0.08)]"
    >
      <div className="flex items-center gap-gutter-md">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface-container-low text-light-primary shrink-0">
          <Icon name={state === 'error' ? 'error' : 'hourglass_top'} className="text-[22px]" />
        </span>
        <h1 className="font-headline text-title-md text-light-on-surface">
          {state === 'error' ? 'Could not load this view' : 'Loading workspace'}
        </h1>
      </div>
      <p className="font-body text-body-md text-light-on-surface-variant">
        {state === 'error'
          ? message ?? 'The model library did not answer.'
          : 'Reading the project folder…'}
      </p>
      {state === 'error' && backHref ? (
        <Link
          to={backHref}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change"
        >
          <Icon name="folder_open" className="text-[16px]" />
          Back to project folders
        </Link>
      ) : null}
    </div>
  </div>
)
