/**
 * Minimal HTTP client — the single fetch boundary for the data path.
 *
 * Builds URLs, attaches headers and abort signals, and maps failures to typed errors.
 * No retries, no middleware, no dependencies.
 *
 * @module data/http/client
 */
import { AbortError, HttpError, NetworkError, isAbortError } from './errors'

export interface HttpClient {
  readonly baseUrl: string
}

export function createHttpClient(baseUrl = ''): HttpClient {
  return { baseUrl }
}

function buildUrl(client: HttpClient, path: string, params: Record<string, string | undefined>): URL {
  const url = new URL(`${client.baseUrl}${path}`, globalThis.location.origin)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, value)
  }
  return url
}

async function readBody(response: Response): Promise<unknown> {
  const contentType = response.headers?.get?.('content-type') ?? ''
  if (contentType.includes('json')) {
    try {
      return await response.json()
    } catch {
      return undefined
    }
  }
  // No content-type or non-json: prefer text, but opportunistically parse JSON
  // (some test doubles / proxies omit content-type).
  if (typeof response.text === 'function') {
    try {
      const text = await response.text()
      if (contentType === '') {
        try {
          return JSON.parse(text)
        } catch {
          /* not JSON */
        }
      }
      return text
    } catch {
      return undefined
    }
  }
  if (typeof response.json === 'function') {
    try {
      return await response.json()
    } catch {
      return undefined
    }
  }
  return undefined
}

async function request(
  client: HttpClient,
  path: string,
  params: Record<string, string | undefined>,
  init: { accept: string; signal?: AbortSignal },
): Promise<Response> {
  const url = buildUrl(client, path, params)
  try {
    const response = await fetch(url, {
      headers: { accept: init.accept },
      signal: init.signal,
    })
    if (!response.ok) {
      const body = await readBody(response)
      throw new HttpError({
        status: response.status,
        statusText: response.statusText,
        url: url.toString(),
        body,
        message: httpErrorMessage(response, url, body),
      })
    }
    return response
  } catch (error) {
    if (isAbortError(error)) {
      throw error instanceof AbortError ? error : new AbortError()
    }
    if (error instanceof HttpError) throw error
    // fetch() rejects with TypeError on network failures (DNS, offline, CORS).
    if (error instanceof TypeError) {
      throw new NetworkError(error.message || 'Network error', { cause: error })
    }
    throw new NetworkError('Network error', { cause: error })
  }
}

function httpErrorMessage(response: Response, url: URL, body: unknown): string {
  if (body && typeof body === 'object' && 'detail' in body) {
    const detail = (body as { detail?: unknown }).detail
    if (typeof detail === 'string' && detail.length > 0) return detail
  }
  return `${response.status} ${response.statusText} from ${url.pathname}${url.search}`
}

/** GET JSON and parse the response. */
export async function getJson<T>(
  client: HttpClient,
  path: string,
  params: Record<string, string | undefined> = {},
  signal?: AbortSignal,
): Promise<T> {
  const response = await request(client, path, params, { accept: 'application/json', signal })
  return (await response.json()) as T
}

/** GET text (e.g. markdown) and return the response body as a string. */
export async function getText(
  client: HttpClient,
  path: string,
  params: Record<string, string | undefined> = {},
  signal?: AbortSignal,
): Promise<string> {
  const response = await request(client, path, params, {
    accept: 'text/markdown, text/plain, */*',
    signal,
  })
  return response.text()
}
