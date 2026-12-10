/**
 * Shared search-parameter contract for the project-scoped routes.
 *
 * `?project=` carries a **root-relative library path**, not a design id. That is how the model
 * service addresses a folder: the real library's directory names are titles which are neither unique
 * nor identifiers, and the design id is a display field resolved from `info.md` or a name suffix.
 * See plan decision D-024.
 *
 * @module lib/search
 */
import type { ProjectAddress } from '../data/types'

/** Parsed search params for `/viewer`, `/assembly` and `/info`. */
export interface ProjectSearch {
  /** Root-relative path of the project folder being viewed. */
  readonly project: ProjectAddress
}

/** Sample project the fixture library is built around, used when the parameter is absent. */
const DEFAULT_PROJECT: ProjectAddress = '/3d-printing/makerworld/3381811'

/**
 * Tolerant validator: a missing, blank or non-string `project` falls back to the sample folder rather
 * than throwing, so a hand-edited URL still renders a screen.
 */
export function validateProjectSearch(search: Record<string, unknown>): ProjectSearch {
  const raw = search.project
  const project = typeof raw === 'string' && raw.trim().length > 0 ? raw.trim() : DEFAULT_PROJECT
  return { project }
}

/** The default address, for links built before a listing has loaded. */
export const defaultProjectAddress = DEFAULT_PROJECT
