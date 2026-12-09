/**
 * Shared search-parameter contract for the project-scoped routes.
 *
 * The Stitch screens hard-link between each other with relative `.html` hrefs that do not exist in
 * this repo, while every workspace screen is really scoped to one project folder. A `?project=`
 * search param preserves the flat URL shape of the mockups and makes the screens deep-linkable.
 * See plan decision D-011.
 *
 * @module lib/search
 */
import { FEATURED_DESIGN_ID } from '../data/fixtures'

/** Parsed search params for `/viewer`, `/assembly` and `/info`. */
export interface ProjectSearch {
  readonly project: string
}

/**
 * Tolerant validator: an absent or empty `project` falls back to the fixture project rather than
 * throwing, so a hand-edited URL still renders a screen.
 */
export function validateProjectSearch(search: Record<string, unknown>): ProjectSearch {
  const raw = search.project
  const project = typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : FEATURED_DESIGN_ID
  return { project }
}
