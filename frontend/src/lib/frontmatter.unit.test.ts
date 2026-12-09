import { describe, expect, it } from 'vitest'
import {
  deriveDocumentTitle,
  parseFrontmatter,
  parseTagList,
} from './frontmatter'

/**
 * Pins the behaviour the metadata screen displays verbatim, and the fallbacks that stop an uploaded
 * file from blanking the page.
 */
describe('parseFrontmatter', () => {
  it('splits a fenced YAML block from the body', () => {
    const result = parseFrontmatter('---\ntitle: Frame\nstatus: inbox\n---\n\n# Body\n')

    expect(result.hasFrontmatter).toBe(true)
    expect(result.metadata).toEqual({ title: 'Frame', status: 'inbox' })
    expect(result.body).toBe('# Body')
  })

  it('strips one layer of surrounding quotes but keeps inner punctuation', () => {
    const { metadata } = parseFrontmatter(
      ['---', 'source_title: "HueForge Frame - MakerWorld"', "author: 'UP 3D'", '---', 'body'].join('\n'),
    )

    expect(metadata.source_title).toBe('HueForge Frame - MakerWorld')
    expect(metadata.author).toBe('UP 3D')
  })

  it('keeps the value after the first colon intact', () => {
    const { metadata } = parseFrontmatter('---\nsource_url: https://example.com/a?b=c#d\n---\nbody')

    expect(metadata.source_url).toBe('https://example.com/a?b=c#d')
  })

  it('leaves inline flow sequences raw so the chip row can parse them', () => {
    const { metadata } = parseFrontmatter('---\ntags: ["a", "b"]\n---\nbody')

    expect(metadata.tags).toBe('["a", "b"]')
  })

  it('ignores lines with no colon and keys with no name', () => {
    const { metadata } = parseFrontmatter(['---', 'plain text line', ': novalue', 'ok: 1', '---', 'b'].join('\n'))

    expect(Object.keys(metadata)).toEqual(['ok'])
  })

  it('returns the whole document as body when no fence pair exists', () => {
    const raw = '# Just markdown\n\nNo frontmatter here.'
    const result = parseFrontmatter(raw)

    expect(result.hasFrontmatter).toBe(false)
    expect(result.metadata).toEqual({})
    expect(result.body).toBe(raw)
  })

  it('tolerates an empty document', () => {
    expect(parseFrontmatter('')).toEqual({ metadata: {}, body: '', hasFrontmatter: false })
  })
})

describe('parseTagList', () => {
  it('unwraps a quoted flow sequence', () => {
    expect(parseTagList('["HUEFORGE", "parametric", "frame"]')).toEqual(['HUEFORGE', 'parametric', 'frame'])
  })

  it('handles a bare comma list', () => {
    expect(parseTagList('voron, functional')).toEqual(['voron', 'functional'])
  })

  it('drops empty members', () => {
    expect(parseTagList('a, , b')).toEqual(['a', 'b'])
  })

  it('returns nothing for absent input', () => {
    expect(parseTagList(undefined)).toEqual([])
  })
})

describe('deriveDocumentTitle', () => {
  it('takes the first level-one heading', () => {
    expect(deriveDocumentTitle('intro\n\n# First\n\n## Second\n\n# Third')).toBe('First')
  })

  it('ignores sub-headings', () => {
    expect(deriveDocumentTitle('## Only an h2')).toBeUndefined()
  })
})
