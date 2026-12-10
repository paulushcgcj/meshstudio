import type { ProjectMeta } from '../data/types'

/**
 * Minimal placeholder meta derived from a project address while real metadata loads.
 * Uses the last path segment for the title; unknown fields are explicit placeholders.
 */
export function fallbackProjectMeta(address: string): ProjectMeta {
  const segments = address.split('/').filter(Boolean)
  const last = segments[segments.length - 1]
  return {
    designId: last ?? '—',
    title: last ?? (address || 'Loading…'),
    domain: '—',
    platform: '—',
    author: '—',
    updated: '—',
    status: 'inbox',
  }
}
