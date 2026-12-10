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

/**
 * Tolerant validator: a missing, blank or non-string `project` returns an empty address so the
 * screen can prompt the user to pick a project instead of fetching a non-existent default.
 */
export function validateProjectSearch(search: Record<string, unknown>): ProjectSearch {
  const raw = search.project
  const project = typeof raw === 'string' ? raw.trim() : ''
  return { project }
}

/** Empty when no project is selected. */
export const defaultProjectAddress: ProjectAddress = ''
