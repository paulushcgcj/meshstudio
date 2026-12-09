import { describe, expect, it } from 'vitest'
import { fixtureRepository } from './repository'
import { fixtures } from './fixtures'
import { formatFromName, kindFromFormat, toDisplayMB } from './types'

/**
 * The seam contract. These tests are what make the future Go swap safe: they assert the shapes the
 * screens depend on, not the incidental values.
 */
describe('fixtureRepository', () => {
  it('answers the workspace root with the categories and projects the directory screen shows', async () => {
    const root = await fixtureRepository.getFolder([])

    expect(root.name).toBe('3d-printing')
    expect(root.categories).toHaveLength(3)
    expect(root.projects).toHaveLength(3)
  })

  it('rejects an unknown trail with folder_not_found', async () => {
    await expect(fixtureRepository.getFolder(['nope'])).rejects.toMatchObject({
      name: 'NotFoundError',
      code: 'folder_not_found',
    })
  })

  it('resolves a nested category through the same call', async () => {
    const nested = await fixtureRepository.getFolder(['cat-frames'])

    expect(nested.name).toBe('Parametric Frames')
    expect(nested.projects).toEqual([])
  })

  it('rejects an unknown project', async () => {
    await expect(fixtureRepository.getProject('9999999')).rejects.toMatchObject({
      code: 'project_not_found',
    })
  })

  it('serves the eight files of the featured folder', async () => {
    const files = await fixtureRepository.getFiles(fixtures.featuredDesignId)

    expect(files).toHaveLength(8)
    expect(files.filter((f) => f.kind === 'model')).toHaveLength(5)
    expect(files.filter((f) => f.kind === 'image')).toHaveLength(3)
  })

  it('reclassifies the mockups’ mislabelled containers by filename', async () => {
    const files = await fixtureRepository.getFiles(fixtures.featuredDesignId)
    const threeMf = files.find((f) => f.name === 'HueForge Frame Elements V2.3mf')
    const glb = files.find((f) => f.name === '3848037-preview.glb')

    expect(threeMf?.format).toBe('3mf')
    expect(glb?.format).toBe('glb')
    expect(threeMf?.kind).toBe('model')
  })

  it('marks only true STL bytes as loadable by STLLoader', async () => {
    const files = await fixtureRepository.getFiles(fixtures.featuredDesignId)

    for (const file of files.filter((f) => f.kind === 'model')) {
      expect(file.renderable).toBe(file.format === 'stl')
    }
  })

  it('fails with info_not_found for a folder that has no info.md', async () => {
    await expect(fixtureRepository.getInfoMd('gimbal-rev-c')).rejects.toMatchObject({
      code: 'info_not_found',
    })
  })

  it('returns raw markdown that actually carries a frontmatter fence', async () => {
    const raw = await fixtureRepository.getInfoMd(fixtures.featuredDesignId)

    expect(raw.startsWith('---')).toBe(true)
    expect(raw).toContain('source_platform: makerworld')
  })

  it('serves an assembly for the featured project only', async () => {
    const plan = await fixtureRepository.getAssembly(fixtures.featuredDesignId)

    expect(plan.buildPlateMm).toEqual({ x: 256, y: 256 })
    expect(plan.parts).toHaveLength(5)
    expect(plan.parts.find((p) => p.id === 'corner_joiner')?.initiallySelected).toBe(false)

    await expect(fixtureRepository.getAssembly('3104892')).rejects.toMatchObject({
      code: 'assembly_not_found',
    })
  })

  it('declares all three arrangements for every part', async () => {
    const plan = await fixtureRepository.getAssembly(fixtures.featuredDesignId)

    for (const part of plan.parts) {
      expect(Object.keys(part.arrangements).sort()).toEqual(['assembled', 'diagonal', 'exploded'])
    }
  })
})

describe('format helpers', () => {
  it.each([
    ['cover.png', 'png'],
    ['model.stl', 'stl'],
    ['part.3mf', '3mf'],
    ['preview.glb', 'glb'],
    ['notes.txt', 'txt'],
    ['no-extension', 'unknown'],
    ['UPPER.STL', 'stl'],
  ])('maps %s to %s', (name, format) => {
    expect(formatFromName(name)).toBe(format)
  })

  it('separates kind from container', () => {
    expect(kindFromFormat('png')).toBe('image')
    expect(kindFromFormat('md')).toBe('document')
    expect(kindFromFormat('stl')).toBe('model')
    expect(kindFromFormat('3mf')).toBe('model')
  })

  it('reports decimal megabytes as the screens display them', () => {
    expect(toDisplayMB(1_500_000)).toBeCloseTo(1.5, 5)
    expect(toDisplayMB(0)).toBe(0)
  })
})

describe('fixture integrity', () => {
  it('lists every directory project through the same index the screens read', () => {
    const ids = [...fixtures.projectIndex.keys()]

    expect(ids).toContain('3381811')
    expect(ids.length).toBeGreaterThanOrEqual(6)
  })

  it('has files for every project so no route can dead-end', () => {
    for (const id of fixtures.projectIndex.keys()) {
      expect(fixtures.filesFor(id).length, `files for ${id}`).toBeGreaterThan(0)
    }
  })

  it('keeps every file id unique inside a project', () => {
    for (const id of fixtures.projectIndex.keys()) {
      const names = fixtures.filesFor(id).map((f) => f.id)
      expect(new Set(names).size, `duplicate ids in ${id}`).toBe(names.length)
    }
  })
})
