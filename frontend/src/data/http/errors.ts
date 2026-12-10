/**
 * Typed transport errors for the HTTP data path.
 *
 * These describe *how* a request failed (status, network, abort). Domain "not found"
 * semantics remain on {@link NotFoundError} in the repository seam.
 *
 * @module data/http/errors
 */

/** Non-2xx HTTP response. */
export class HttpError extends Error {
  readonly status: number
  readonly statusText: string
  readonly url: string
  /** Parsed JSON body when available, otherwise raw text, otherwise `undefined`. */
  readonly body: unknown

  constructor(init: {
    status: number
    statusText: string
    url: string
    body?: unknown
    message?: string
  }) {
    super(init.message ?? `HTTP ${init.status} ${init.statusText} from ${init.url}`)
    this.name = 'HttpError'
    this.status = init.status
    this.statusText = init.statusText
    this.url = init.url
    this.body = init.body
  }
}

/** The request was aborted via an AbortSignal. */
export class AbortError extends Error {
  constructor(message = 'Request aborted') {
    super(message)
    this.name = 'AbortError'
  }
}

/** The request failed before a response was received (DNS, offline, CORS, etc.). */
export class NetworkError extends Error {
  constructor(message = 'Network error', options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'NetworkError'
  }
}

export function isHttpError(error: unknown): error is HttpError {
  return error instanceof HttpError
}

export function isAbortError(error: unknown): error is AbortError {
  return (
    error instanceof AbortError ||
    (error instanceof DOMException && error.name === 'AbortError')
  )
}

export function isNetworkError(error: unknown): error is NetworkError {
  return error instanceof NetworkError
}
