import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  folderOptions,
  queryKeys,
  useAssembly,
  useFolder,
  useInfoMd,
  useProjectFiles,
  useProjectMeta,
} from './queries'
import { createTestQueryClient } from '../test/harness'

/** Wraps a hook render in a provider so the cache is real but isolated. */
function wrapper(client = createTestQueryClient()) {
  return ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children)
}

describe('query keys', () => {
  it('namespaces by resource and project so two projects never share a cache entry', () => {
    expect(queryKeys.files('3381811')).toEqual(['files', '3381811'])
    expect(queryKeys.files('2910442')).not.toEqual(queryKeys.files('3381811'))
  })

  it('gives the root its own entry so it never collides with a folder', () => {
    expect(queryKeys.folder('')).toEqual(['folder', '~'])
    expect(queryKeys.folder('/3d-printing/HueForge & Wall Art')).toEqual([
      'folder',
      '/3d-printing/HueForge & Wall Art',
    ])
  })

  it('does not collide between resource kinds for the same id', () => {
    expect(queryKeys.infoMd('3381811')).not.toEqual(queryKeys.assembly('3381811'))
  })
})

describe('query options', () => {
  it('binds each option set to its repository method and key', () => {
    const options = folderOptions('')
    expect(options.queryKey).toEqual(['folder', '~'])
    expect(options.queryFn).toBeTypeOf('function')
  })
})

describe('hooks against the fixture seam', () => {
  it('resolves the root folder', async () => {
    const { result } = renderHook(() => useFolder(''), { wrapper: wrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.name).toBe('3d-printing')
    expect(result.current.data?.categories).toHaveLength(3)
  })

  it('resolves the featured project files', async () => {
    const { result } = renderHook(() => useProjectFiles('/3d-printing/makerworld/3381811'), { wrapper: wrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const items = result.current.data?.pages.flatMap((page) => page.items) ?? []
    expect(items).toHaveLength(8)
    expect(result.current.hasNextPage).toBe(false)
  })

  it('resolves project metadata', async () => {
    const { result } = renderHook(() => useProjectMeta('/3d-printing/makerworld/3381811'), { wrapper: wrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.designId).toBe('3381811')
    expect(result.current.data?.sourceUrl).toContain('makerworld')
  })

  it('resolves an assembly plan', async () => {
    const { result } = renderHook(() => useAssembly('/3d-printing/makerworld/3381811'), { wrapper: wrapper() })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.parts).toHaveLength(5)
  })

  it('surfaces info_not_found as an error rather than an empty document', async () => {
    const { result } = renderHook(() => useInfoMd('/3d-printing/local-cad/gimbal-rev-c'), { wrapper: wrapper() })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect((result.current.error as Error & { code?: string }).code).toBe('info_not_found')
  })

  it('surfaces an unknown project as an error', async () => {
    const { result } = renderHook(() => useProjectMeta('/nope'), { wrapper: wrapper() })

    await waitFor(() => expect(result.current.isError).toBe(true))
  })
})
