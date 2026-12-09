import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Icon } from '../../ui/Icon'

/**
 * Contains a WebGL failure to the canvas area.
 *
 * `@react-three/fiber` throws during render when the browser cannot create a WebGL context, and
 * without a boundary here that throw escapes to the route's default error component — blanking the
 * file list, the transform tools and the breadcrumb along with the viewport. The scene is one panel
 * of this workspace, so only the scene may be lost.
 *
 * This is the only error boundary in the app, which matches what it guards: the two 3D viewports.
 * Everything else surfaces failures through query state and `ScreenFallback`.
 */
export interface CanvasErrorBoundaryProps {
  /** Accessible name for the degraded region, e.g. the canvas it wraps. */
  readonly label: string
  /** Extra hint for why the scene may be unavailable. @default undefined */
  readonly hint?: string
  readonly children: ReactNode
}

interface CanvasErrorBoundaryState {
  readonly failed: boolean
}

/** Renders a placeholder instead of letting a WebGL failure take down the screen. */
export class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
  override state: CanvasErrorBoundaryState = { failed: false }

  static getDerivedStateFromError(): CanvasErrorBoundaryState {
    return { failed: true }
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep the failure diagnosable without a console the user can see.
    console.error(`${this.props.label} failed to render`, error, info.componentStack)
  }

  private readonly retry = (): void => {
    this.setState({ failed: false })
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children

    return (
      <div
        role="alert"
        aria-label={this.props.label}
        className="w-full h-full flex items-center justify-center p-gutter-xl"
      >
        <div className="max-w-sm rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl flex flex-col gap-gutter-sm shadow-[0_8px_24px_-4px_rgba(25,28,35,0.08)]">
          <div className="flex items-center gap-gutter-md">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface-container-low text-light-primary shrink-0">
              <Icon name="view_in_ar" className="text-[22px]" />
            </span>
            <h2 className="font-headline text-title-md text-light-on-surface">3D view unavailable</h2>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant">
            This browser could not create a WebGL context, so the scene cannot be drawn. Folder
            contents and metadata on the side panels are still usable.
          </p>
          {this.props.hint ? (
            <p className="font-mono text-mono-xs text-light-on-surface-variant">{this.props.hint}</p>
          ) : null}
          <button
            type="button"
            onClick={this.retry}
            className="self-start inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container text-light-on-surface font-label text-label-md transition-colors duration-state-change"
          >
            <Icon name="restart_alt" className="text-[16px] text-light-primary" />
            Retry
          </button>
        </div>
      </div>
    )
  }
}
