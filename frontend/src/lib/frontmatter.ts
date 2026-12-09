/**
 * `info.md` frontmatter parsing.
 *
 * Ports `parseFrontmatterAndBody` from `stitch/metadata_info_panel_view/code.html:254-267`, keeping
 * its observable behaviour — `key: value` lines only, one-level, quotes stripped, everything after
 * the closing fence treated as the body — because the screens display exactly those raw pairs.
 * Unparseable input yields empty metadata rather than throwing, matching the source fallback.
 *
 * @module lib/frontmatter
 */

/** Result of splitting a Markdown document into frontmatter pairs and body text. */
export interface ParsedFrontmatter {
  /** Frontmatter keys in source order, values unquoted. */
  readonly metadata: Readonly<Record<string, string>>
  /** Markdown body after the closing fence, trimmed. */
  readonly body: string
  /** True when a `---` fence pair was found. */
  readonly hasFrontmatter: boolean
}

const FENCE_PAIR = /^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/

/** Strips one layer of matching surrounding quotes. */
function unquote(value: string): string {
  const isDouble = value.startsWith('"') && value.endsWith('"') && value.length > 1
  const isSingle = value.startsWith("'") && value.endsWith("'") && value.length > 1
  return isDouble || isSingle ? value.slice(1, -1) : value
}

/**
 * Splits raw `info.md` text into pure YAML frontmatter metadata and the Markdown body.
 * Inline flow sequences (`tags: ["a", "b"]`) stay as raw text — the screens render them either as
 * a chip row or verbatim, and re-serialising them here would lose that distinction.
 */
export function parseFrontmatter(raw: string): ParsedFrontmatter {
  const match = FENCE_PAIR.exec(raw)
  if (!match) return { metadata: {}, body: raw, hasFrontmatter: false }

  const metadata: Record<string, string> = {}
  for (const line of match[1].split('\n')) {
    const separator = line.indexOf(':')
    if (separator === -1) continue
    const key = line.slice(0, separator).trim()
    if (key.length === 0) continue
    metadata[key] = unquote(line.slice(separator + 1).trim())
  }

  return { metadata, body: match[2].trim(), hasFrontmatter: true }
}

/** Frontmatter tags as a list, handling both `["a", "b"]` and bare `a, b`. */
export function parseTagList(value: string | undefined): readonly string[] {
  if (!value) return []
  return value
    .replace(/^[\s[]+|[\]\s]+$/g, '')
    .split(',')
    .map((tag) => unquote(tag.trim()))
    .filter((tag) => tag.length > 0)
}

/**
 * Turns the project's `info.md` into the breadcrumb/header metadata the workspace screens show.
 * Mirrors `handleUploadInfoMd` (`stitch/stl_visualizer_workspace/code.html:598-613`): the first
 * `#` heading wins as the title, and absent keys keep their previous value.
 */
export function deriveDocumentTitle(body: string): string | undefined {
  const heading = /^#\s+(.+)$/m.exec(body)
  return heading ? heading[1].trim() : undefined
}
