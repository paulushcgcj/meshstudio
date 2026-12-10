import { describe, expect, it, vi } from 'vitest'
import { canonical, createHttpRepository, fixtureRepository } from './repository'
import { fixtures } from './fixtures'
import type { ProjectFile } from './types'
import { formatFromName, kindFromFormat, toDisplayMB } from './types'

/**
 * The seam contract. These tests are what make the fixture-to-service swap safe: they assert the
 * shapes and failure modes every screen relies on, and they run against both implementations.
 */
const FEATURED = '/3d-printing/makerworld/3381811'

describe('canonical', () => {
  it.each([
    ['', ''],
    ['/', ''],
    ['/a/b', '/a/b'],
    ['a/b', '/a/b'],
    ['/a/b/', '/a/b'],
    ['  /a//b/  ', '/a//b'],
  ])('normalises %j to %j', (input, expected) => {
    // The trailing-slash-only case is what keeps three spellings of one folder from becoming three
    // cache entries.
    expect(canonical(input)).toBe(expected)
  })
})

describe('fixtureRepository', () => {
  it('answers the workspace root for an empty path', async () => {
    const root = await fixtureRepository.getFolder('')

    expect(root.name).toBe('3d-printing')
    expect(root.categories).toHaveLength(3)
    expect(root.projects).toHaveLength(3)
  })

  it('accepts the root path spelled several ways', async () => {
    const bare = await fixtureRepository.getFolder('/')
    const named = await fixtureRepository.getFolder('/3d-printing')

    expect(bare.categories).toHaveLength(named.categories.length)
  })

  it('resolves a nested category by its own path, not by position', async () => {
    const nested = await fixtureRepository.getFolder('/3d-printing/HueForge & Wall Art/Parametric Frames')

    expect(nested.name).toBe('Parametric Frames')
    expect(nested.projects).toEqual([])
  })

  it('rejects an unknown folder path', async () => {
    await expect(fixtureRepository.getFolder('/nope')).rejects.toMatchObject({
      name: 'NotFoundError',
      code: 'folder_not_found',
    })
  })

  it('serves the same project through either of its recorded paths', async () => {
    const fromPlatform = await fixtureRepository.getProject('/3d-printing/makerworld/3381811')
    const fromCategory = await fixtureRepository.getProject('/3d-printing/HueForge & Wall Art/3381811')

    expect(fromPlatform.designId).toBe('3381811')
    expect(fromCategory.designId).toBe(fromPlatform.designId)
    expect(fromCategory.path).toContain('HueForge')
  })

  it('rejects an unknown project path', async () => {
    await expect(fixtureRepository.getProject('/3d-printing/makerworld/9999999')).rejects.toMatchObject({
      code: 'project_not_found',
    })
  })

  it('serves the eight files of the featured folder', async () => {
    const page = await fixtureRepository.getFiles(FEATURED)

    expect(page.items).toHaveLength(8)
    expect(page.nextCursor).toBeNull()
    expect(page.total).toBeNull()
    expect(page.truncated).toBe(false)
    expect(page.items.filter((f) => f.kind === 'model')).toHaveLength(5)
    expect(page.items.filter((f) => f.kind === 'image')).toHaveLength(3)
  })

  it('paginates files with cursor and limit', async () => {
    const first = await fixtureRepository.getFiles(FEATURED, undefined, { limit: 2 })
    expect(first.items).toHaveLength(2)
    expect(first.nextCursor).toBe('2')
    expect(first.total).toBeNull()
    expect(first.truncated).toBe(false)

    const second = await fixtureRepository.getFiles(FEATURED, undefined, {
      cursor: first.nextCursor ?? undefined,
      limit: 2,
    })
    expect(second.items).toHaveLength(2)
    expect(second.nextCursor).toBe('4')

    const rest = await fixtureRepository.getFiles(FEATURED, undefined, { cursor: '6', limit: 10 })
    expect(rest.items).toHaveLength(2)
    expect(rest.nextCursor).toBeNull()
  })

  it('reclassifies the mockups’ mislabelled containers by filename', async () => {
    const { items } = await fixtureRepository.getFiles(FEATURED)
    const threeMf = items.find((f) => f.name === 'HueForge Frame Elements V2.3mf')
    const glb = items.find((f) => f.name === '3848037-preview.glb')

    expect(threeMf?.format).toBe('3mf')
    expect(glb?.format).toBe('glb')
    expect(threeMf?.kind).toBe('model')
  })

  it('marks browser-renderable model formats as loadable', async () => {
    const { items } = await fixtureRepository.getFiles(FEATURED)

    for (const file of items.filter((f) => f.kind === 'model')) {
      const expected = ['stl', 'obj', '3mf', 'glb', 'gltf'].includes(file.format)
      expect(file.renderable).toBe(expected)
    }
  })

  it('fills breadcrumb metadata the folder summary alone cannot provide', async () => {
    const meta = await fixtureRepository.getProjectMeta(FEATURED)

    expect(meta.designId).toBe('3381811')
    expect(meta.platform).toBe('makerworld')
    expect(meta.domain).toBe('3d-printing')
    expect(meta.sourceUrl).toContain('makerworld.com')
  })

  it('fails with info_not_found for a folder that has no info.md', async () => {
    await expect(fixtureRepository.getInfoMd('/3d-printing/local-cad/gimbal-rev-c')).rejects.toMatchObject({
      code: 'info_not_found',
    })
  })

  it('returns raw markdown that actually carries a frontmatter fence', async () => {
    const raw = await fixtureRepository.getInfoMd(FEATURED)

    expect(raw.startsWith('---')).toBe(true)
    expect(raw).toContain('source_platform: makerworld')
  })

  it('synthesises a readable document for other folders that claim one', async () => {
    const raw = await fixtureRepository.getInfoMd('/3d-printing/makerworld/3104892')

    expect(raw).toContain('# Raspberry Pi 5 Snap Case')
    expect(raw).toContain('design_id: 3104892')
  })

  it('serves an assembly for the featured project only', async () => {
    const plan = await fixtureRepository.getAssembly(FEATURED)

    expect(plan.buildPlateMm).toEqual({ x: 256, y: 256 })
    expect(plan.parts).toHaveLength(5)
    expect(plan.parts.find((p) => p.id === 'corner_joiner')?.initiallySelected).toBe(false)

    await expect(fixtureRepository.getAssembly('/3d-printing/makerworld/3104892')).rejects.toMatchObject({
      code: 'assembly_not_found',
    })
  })

  it('declares all three arrangements for every part', async () => {
    const plan = await fixtureRepository.getAssembly(FEATURED)

    for (const part of plan.parts) {
      expect(Object.keys(part.arrangements).sort()).toEqual(['assembled', 'diagonal', 'exploded'])
    }
  })

  it('builds an asset URL the service understands', () => {
    const url = fixtureRepository.assetUrl(FEATURED, 'files/Notebook v1.3mf')

    expect(url).toContain('/api/v1/project/asset?')
    expect(url).toContain(encodeURIComponent(FEATURED))
    expect(url).toContain(encodeURIComponent('files/Notebook v1.3mf'))
  })

  it('searches the whole fixture tree, projects before categories', async () => {
    const page = await fixtureRepository.search('hueforge')

    expect(page.items.length).toBeGreaterThan(0)
    expect(page.items[0].kind).toBe('project')
    expect(page.items[0].path.startsWith('/')).toBe(true)

    // Too-short terms behave like the service: no request-time error, just no search.
    const short = await fixtureRepository.search('h')
    expect(short.items).toEqual([])
  })
})

describe('httpRepository', () => {
  /** Fetch stub returning one payload; records the URL each call used. */
  function stubFetch(json: unknown, init: { ok?: boolean; status?: number } = {}) {
    const calls: string[] = []
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      calls.push(String(input))
      return {
        ok: init.ok ?? true,
        status: init.status ?? 200,
        statusText: 'OK',
        json: async () => json,
        text: async () => (typeof json === 'string' ? json : JSON.stringify(json)),
      }
    })
    globalThis.fetch = fetchImpl as unknown as typeof fetch
    return calls
  }

  it('sends the folder path as a query parameter', async () => {
    const calls = stubFetch({ id: '/Household', name: 'Household', path: ['Household'], categories: [], projects: [] })

    await createHttpRepository('').getFolder('/Household')

    expect(calls[0]).toContain('/api/v1/folders?path=%2FHousehold')
  })

  it('omits the path parameter for the root so the service sees no empty filter', async () => {
    const calls = stubFetch({ id: '/', name: 'root', path: [], categories: [], projects: [] })

    await createHttpRepository('').getFolder('')

    expect(calls[0]).not.toContain('path=')
  })

  it('re-derives format, kind and renderable instead of trusting the payload', async () => {
    stubFetch({
      items: [
        { id: 'a.stl', name: 'a.stl', kind: 'image', format: 'png', sizeBytes: 10, renderable: true },
        { id: 'b.step', name: 'b.step', kind: 'model', format: 'stl', sizeBytes: 20, renderable: true },
        { id: 'c.scad', name: 'c.scad', kind: 'model', format: 'step', sizeBytes: 5, renderable: false },
      ],
      nextCursor: null,
      total: null,
      truncated: false,
    })

    const page = await createHttpRepository('').getFiles('/x')

    // A server that mislabels a file cannot put an image in the 3D scene or mark a non-renderable model as renderable.
    expect(page.items.map((f) => f.kind)).toEqual(['model', 'model', 'model'])
    expect(page.items.map((f) => f.renderable)).toEqual([true, false, true])
    expect(page.items[2]?.format).toBe('scad')
    expect(page.nextCursor).toBeNull()
  })

  it('requests library search with the encoded term and normalizes the listing', async () => {
    const calls = stubFetch({
      items: [{ kind: 'category', name: 'Saturnine things', path: '/Warhammer/Saturnine things' }],
      truncated: true,
    })

    const page = await createHttpRepository('').search('saturnine')

    expect(calls[0]).toContain('/api/v1/search?')
    expect(calls[0]).toContain('q=saturnine')
    expect(page.items).toEqual([
      { kind: 'category', name: 'Saturnine things', path: '/Warhammer/Saturnine things' },
    ])
    expect(page.truncated).toBe(true)
  })

  it('treats a missing items array as empty', async () => {
    stubFetch({})

    const page = await createHttpRepository('').search('anything', undefined, 5)

    expect(page).toEqual({ items: [], truncated: false })
  })

  it('sends limit and cursor when requesting a files page', async () => {
    const calls = stubFetch({ items: [], nextCursor: null, total: null, truncated: false })

    await createHttpRepository('').getFiles('/x', undefined, { limit: 50, cursor: '200' })

    expect(calls[0]).toContain('/api/v1/project/files?')
    expect(calls[0]).toContain('path=%2Fx')
    expect(calls[0]).toContain('limit=50')
    expect(calls[0]).toContain('cursor=200')
  })

  it('translates problem+json failures into typed errors', async () => {
    stubFetch({ code: 'info_not_found', detail: 'no info.md' }, { ok: false, status: 404 })

    await expect(createHttpRepository('').getInfoMd('/x')).rejects.toMatchObject({
      name: 'NotFoundError',
      code: 'info_not_found',
    })
  })

  it('surfaces a non-JSON failure without throwing inside the error handler', async () => {
    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      status: 502,
      statusText: 'Bad Gateway',
      json: async () => {
        throw new SyntaxError('not json')
      },
    })) as unknown as typeof fetch

    await expect(createHttpRepository('').getFiles('/x')).rejects.toThrow(/502/)
  })

  it('fills empty metadata from the summary so breadcrumbs stay readable', async () => {
    stubFetch(
      { designId: 'Decoration', title: 'Decoration', domain: '', platform: 'local-cad', author: '', updated: '2026-11-24', status: 'inbox' },
    )

    const meta = await createHttpRepository('').getProjectMeta('/Decoration')

    expect(meta.domain).toBe('local-cad')
    expect(meta.author).toBe('Unknown author')
  })

  it('prefixes every request when given an absolute base', async () => {
    const calls = stubFetch({ items: [], nextCursor: null, total: null, truncated: false })

    await createHttpRepository('http://127.0.0.1:8080').getFiles('/x')

    expect(calls[0]).toBe('http://127.0.0.1:8080/api/v1/project/files?path=%2Fx')
  })
})

describe('format helpers', () => {
  it.each([
    ['cover.png', 'png'],
    ['cover.gif', 'gif'],
    ['model.stl', 'stl'],
    ['part.3mf', '3mf'],
    ['preview.glb', 'glb'],
    ['thing.obj', 'obj'],
    ['sculpt.blend', 'blend'],
    ['parametric.scad', 'scad'],
    ['notes.txt', 'txt'],
    ['no-extension', 'unknown'],
    ['UPPER.STL', 'stl'],
  ])('maps %s to %s', (name, format) => {
    expect(formatFromName(name)).toBe(format)
  })

  it('separates kind from container', () => {
    expect(kindFromFormat('png')).toBe('image')
    expect(kindFromFormat('gif')).toBe('image')
    expect(kindFromFormat('md')).toBe('document')
    expect(kindFromFormat('stl')).toBe('model')
    expect(kindFromFormat('3mf')).toBe('model')
    expect(kindFromFormat('blend')).toBe('model')
    expect(kindFromFormat('scad')).toBe('model')
  })

  it('reports decimal megabytes as the screens display them', () => {
    expect(toDisplayMB(1_500_000)).toBeCloseTo(1.5, 5)
    expect(toDisplayMB(0)).toBe(0)
  })
})

describe('fixture integrity', () => {
  it('indexes every listed project by path', () => {
    for (const project of fixtures.folderTree.projects) {
      expect(() => fixtureRepository.getProject(project.path)).not.toThrow()
    }
  })

  it('gives every category a distinct path', () => {
    const paths = new Set<string>()
    const walk = (nodes: readonly { path: string; children: { categories: readonly unknown[] } }[]): void => {
      for (const node of nodes) {
        paths.add(node.path)
        walk(node.children.categories as never[])
      }
    }
    walk(fixtures.folderTree.categories)

    expect(paths.size).toBe(5)
  })

  it('has files for every project so no route can dead-end', () => {
    for (const summary of fixtures.projectIndex.values()) {
      expect(fixtures.filesFor(summary.designId).length, `files for ${summary.designId}`).toBeGreaterThan(0)
    }
  })

  it('keeps every file id unique inside a project', () => {
    for (const summary of fixtures.projectIndex.values()) {
      const ids = fixtures.filesFor(summary.designId).map((f: ProjectFile) => f.id)
      expect(new Set(ids).size, `duplicate ids in ${summary.designId}`).toBe(ids.length)
    }
  })
})
