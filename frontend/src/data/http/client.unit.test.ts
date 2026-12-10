import { describe, expect, it, vi } from 'vitest'
import { createHttpClient, getJson, getText } from './client'
import { AbortError, HttpError, NetworkError, isAbortError, isHttpError, isNetworkError } from './errors'

describe('http client', () => {
  it('maps non-ok responses to HttpError with parsed problem body', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      headers: new Headers({ 'content-type': 'application/problem+json' }),
      json: async () => ({ code: 'folder_not_found', detail: 'no folder' }),
      text: async () => '',
    })) as unknown as typeof fetch

    const err = await getJson(createHttpClient(''), '/api/v1/folders', { path: '/nope' }).catch((e: unknown) => e)

    expect(isHttpError(err)).toBe(true)
    const http = err as HttpError
    expect(http.status).toBe(404)
    expect(http.url).toContain('/api/v1/folders?path=%2Fnope')
    expect(http.body).toMatchObject({ code: 'folder_not_found' })
    expect(http.message).toBe('no folder')
  })

  it('maps aborts to AbortError', async () => {
    globalThis.fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const signal = init?.signal
      return await new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'))
        })
      })
    }) as unknown as typeof fetch

    const controller = new AbortController()
    const promise = getJson(createHttpClient(''), '/api/v1/folders', {}, controller.signal)
    controller.abort()

    const err = await promise.catch((e: unknown) => e)
    expect(isAbortError(err)).toBe(true)
    expect(err).toBeInstanceOf(AbortError)
  })

  it('maps network failures to NetworkError', async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch

    const err = await getJson(createHttpClient(''), '/api/v1/folders').catch((e: unknown) => e)

    expect(isNetworkError(err)).toBe(true)
    expect(err).toBeInstanceOf(NetworkError)
    expect((err as Error).message).toContain('Failed to fetch')
  })

  it('passes signal and accept header on text requests', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init })
      return {
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: new Headers({ 'content-type': 'text/markdown' }),
        text: async () => '# hello',
      }
    }) as unknown as typeof fetch

    const controller = new AbortController()
    const text = await getText(createHttpClient('http://example.test'), '/api/v1/project/info', { path: '/x' }, controller.signal)

    expect(text).toBe('# hello')
    expect(calls[0]?.url).toBe('http://example.test/api/v1/project/info?path=%2Fx')
    const headers = calls[0]?.init?.headers as Record<string, string>
    expect(headers.accept).toContain('text/markdown')
    expect(calls[0]?.init?.signal).toBe(controller.signal)
  })
})
