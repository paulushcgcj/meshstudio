import type { FC, ReactNode } from 'react'
import { cx } from '../../../lib/cx'

/**
 * Panel section heading with an optional trailing affordance.
 *
 * Source: the repeated `flex items-center justify-between` header rows in
 * `stitch/stl_visualizer_workspace/code.html:506-509`, `:526-529`, `:548-550` and
 * `stitch/multi_model_assembly_alignment_studio/code.html:520-523`.
 */
export interface SectionHeadingProps {
  /** Heading text. */
  readonly title: string
  /** Optional id so a section can be referenced by `aria-labelledby`. @default undefined */
  readonly id?: string
  /** Heading level. @default 3 */
  readonly level?: 2 | 3
  /** Trailing control or annotation, right-aligned. @default undefined */
  readonly action?: ReactNode
  /** Adds a bottom divider, matching grouped sections in the source. @default false */
  readonly divided?: boolean
}

/** Title row pairing a `title-sm` heading with an optional right-aligned action. */
export const SectionHeading: FC<SectionHeadingProps> = ({
  title,
  id,
  level = 3,
  action,
  divided = false,
}) => {
  const Heading = level === 2 ? 'h2' : 'h3'

  return (
    <div
      className={cx(
        'flex items-center justify-between gap-gutter-sm',
        divided && 'pb-gutter-md border-b border-light-outline-variant',
      )}
    >
      <Heading id={id} className="font-title text-title-sm text-light-on-surface">
        {title}
      </Heading>
      {action}
    </div>
  )
}
