/// <reference types="vite/client" />

/**
 * Typed client environment.
 *
 * Declaring these explicitly matters: an undeclared `import.meta.env` key reads as `undefined`, so a
 * typo in the variable name would silently fall back to the bundled fixtures instead of talking to
 * the service, and would look like the backend was broken.
 */
interface ImportMetaEnv {
  /**
   * Base URL for the model service.
   *
   * Unset means use the fixture repository. Use `"/"` for same-origin `/api/v1` requests through the
   * dev/preview proxy. An empty value is treated as unset (with a warning) because Vite drops empty
   * env values.
   */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
