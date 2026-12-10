import { describe, expect, it, vi } from 'vitest'
import { resolveApiMode } from './env'

describe('resolveApiMode', () => {
  it('returns fixture mode when unset', () => {
    expect(resolveApiMode(undefined)).toEqual({ mode: 'fixture' })
  })

  it('treats "/" as same-origin http mode', () => {
    expect(resolveApiMode('/')).toEqual({ mode: 'http', baseUrl: '' })
  })

  it('treats a trimmed "/" as same-origin http mode', () => {
    expect(resolveApiMode('  /  ')).toEqual({ mode: 'http', baseUrl: '' })
  })

  it('keeps a relative base path', () => {
    expect(resolveApiMode('/api-proxy')).toEqual({ mode: 'http', baseUrl: '/api-proxy' })
  })

  it('keeps an absolute http(s) base and strips trailing slashes', () => {
    expect(resolveApiMode('http://127.0.0.1:8080/')).toEqual({
      mode: 'http',
      baseUrl: 'http://127.0.0.1:8080',
    })
  })

  it('treats empty string as fixture and warns (Vite drops empty env values)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveApiMode('')).toEqual({ mode: 'fixture' })
    expect(warn).toHaveBeenCalledOnce()
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/VITE_API_BASE_URL/)
    warn.mockRestore()
  })

  it('treats whitespace-only as fixture and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveApiMode('   ')).toEqual({ mode: 'fixture' })
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })
})
