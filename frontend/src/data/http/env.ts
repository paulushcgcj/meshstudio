/**
 * Resolves `VITE_API_BASE_URL` into an explicit data-source mode.
 *
 * The value is inlined at build time, so it must be present when `vite build` runs.
 *
 * - `undefined` (unset) -> fixture repository (no server).
 * - `"/"` -> same-origin HTTP via the Vite proxy (`baseUrl` is `""`).
 * - Any other relative/absolute URL -> HTTP with that base.
 * - `""` / whitespace-only -> fixture repository + a warning. Vite drops empty env
 *   values entirely, so an empty string is indistinguishable from "unset" in config;
 *   treating it as same-origin would be a silent footgun.
 *
 * @module data/http/env
 */

export type ApiMode =
  | { readonly mode: 'fixture' }
  | { readonly mode: 'http'; readonly baseUrl: string }

/** Normalises a configured base URL into the prefix used for URL building. */
function normalizeBaseUrl(value: string): string {
  const trimmed = value.trim()
  if (trimmed === '/') return ''
  return trimmed.replace(/\/+$/, '')
}

/**
 * Parses the raw env value into a discriminated mode.
 *
 * Exported for unit tests; production code uses {@link resolveApiModeFromEnv}.
 */
export function resolveApiMode(value: string | undefined): ApiMode {
  if (value === undefined) return { mode: 'fixture' }

  const trimmed = value.trim()
  if (trimmed === '') {
    console.warn(
      '[meshstudio] VITE_API_BASE_URL is empty; falling back to fixture data. ' +
        'Use "/" for same-origin /api requests, or unset the variable for fixtures.',
    )
    return { mode: 'fixture' }
  }

  return { mode: 'http', baseUrl: normalizeBaseUrl(trimmed) }
}

/** Reads the build-time env and resolves the data-source mode. */
export function resolveApiModeFromEnv(): ApiMode {
  return resolveApiMode(import.meta.env.VITE_API_BASE_URL)
}
