import type { FC } from 'react'

/**
 * Bottom-centre canvas hint.
 *
 * Source: `stitch/stl_visualizer_workspace/code.html:659-663` and
 * `stitch/multi_model_assembly_alignment_studio/code.html:541-545`. Pointer-transparent so it never
 * blocks orbiting, and its copy changes with the active tool mode.
 */
export interface HintBarProps {
  /** Hint sentence; state-dependent copy comes from the owning screen. */
  readonly text: string
}

/** Non-interactive caption pill floating above the bottom inset. */
export const HintBar: FC<HintBarProps> = ({ text }) => (
  <div className="fixed bottom-viewport-inset left-1/2 -translate-x-1/2 z-10 pointer-events-none">
    <div className="inline-flex items-center px-gutter-lg py-gutter-xs rounded-full bg-light-surface-container-lowest/90 border border-light-outline-variant shadow-[0_2px_8px_rgba(25,28,35,0.06)]">
      <span className="font-body text-body-sm text-light-on-surface-variant">{text}</span>
    </div>
  </div>
)
