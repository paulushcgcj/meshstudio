import type { FC, ReactNode } from 'react'
import { isValidElement, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Chip } from '../../../components/ui/Chip'
import { Icon } from '../../../components/ui/Icon'
import { PanelRail } from '../../../components/ui/PanelRail'
import { PillToggleGroup } from '../../../components/ui/PillToggleGroup'
import { WorkspaceTopBar } from '../../../components/chrome/WorkspaceTopBar'
import { Link } from '@tanstack/react-router'
import type { Crumb } from '../../../components/ui/Breadcrumb'
import type { ProjectMeta } from '../../../data/types'
import { parseFrontmatter, parseTagList } from '../../../lib/frontmatter'
import { cx } from '../../../lib/cx'

/**
 * Metadata & Info Panel View.
 *
 * Source: `stitch/metadata_info_panel_view/code.html` — `FrontmatterPanel` (323-367),
 * `ParsedMarkdownCard` (369-392), the outline rail (467-489) and `App` (394-491).
 *
 * The source renders Markdown by stringifying HTML through `formatInline` (269) into six
 * `dangerouslySetInnerHTML` call sites (378-387). That is an injection sink over text chosen by a
 * file picker. This port keeps the same block-level token classes but renders through
 * `react-markdown` + `remark-gfm`, which escapes by default (plan decision D-007).
 */
export interface MetadataInfoViewProps {
  readonly meta: ProjectMeta
  /** Root-relative library path used for workspace navigation links. */
  readonly address?: string
  /** Raw `info.md` text; upload replaces it. */
  readonly initialMarkdown: string
  readonly isLoading?: boolean
}

/** Extracts `##` headings for the outline, matching the source's slug rule (`code.html:291`). */
function outlineSections(body: string): readonly { id: string; title: string }[] {
  const sections: { id: string; title: string }[] = []
  for (const line of body.split('\n')) {
    if (!line.startsWith('## ')) continue
    const title = line.slice(3).trim()
    sections.push({ id: `sec-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, title })
  }
  return sections
}

/** Concatenates the text content of rendered children, used to spot callout markers. */
function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children)
  return ''
}

const CALLOUT = /^\s*\[!([a-zA-Z]+)\]\s*/

/** Blockquote, with the source's `[!info]` callout treatment (`code.html:301`, `:379`). */
const MarkdownBlockquote: FC<{ children?: ReactNode }> = ({ children }) => {
  const raw = textOf(children)
  const match = CALLOUT.exec(raw)
  const label = match ? match[1].toUpperCase() : null

  return (
    <blockquote className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-xs">
      {label ? (
        <span className="inline-flex items-center gap-gutter-xs font-mono text-mono-xs text-light-primary">
          <Icon name="info" className="text-[15px]" />
          {label}
        </span>
      ) : null}
      {children}
    </blockquote>
  )
}

/** Token-styled Markdown block map mirroring the source's rendered classes. */
const MARKDOWN_COMPONENTS = {
  h1: ({ children }: { children?: ReactNode }) => (
    <h1 className="font-headline text-display-lg-mobile text-light-on-surface text-balance">
      {children}
    </h1>
  ),
  h2: ({ children, id }: { children?: ReactNode; id?: string }) => (
    <h2
      id={id}
      className="font-headline text-headline-md text-light-on-surface pt-gutter-sm scroll-mt-24 border-t border-light-outline-variant"
    >
      {children}
    </h2>
  ),
  h3: ({ children }: { children?: ReactNode }) => (
    <h3 className="font-headline text-title-md text-light-on-surface">{children}</h3>
  ),
  p: ({ children }: { children?: ReactNode }) => (
    <p className="font-body text-body-md text-light-on-surface-variant text-pretty leading-relaxed">
      {children}
    </p>
  ),
  ul: ({ children }: { children?: ReactNode }) => (
    <ul className="list-disc pl-gutter-xl flex flex-col gap-gutter-xs">{children}</ul>
  ),
  ol: ({ children }: { children?: ReactNode }) => (
    <ol className="list-decimal pl-gutter-xl flex flex-col gap-gutter-xs">{children}</ol>
  ),
  li: ({ children }: { children?: ReactNode }) => (
    <li className="font-body text-body-md text-light-on-surface-variant">{children}</li>
  ),
  a: ({ href, children }: { href?: string; children?: ReactNode }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-light-primary underline decoration-light-primary/40 underline-offset-2 hover:decoration-light-primary"
    >
      {children}
    </a>
  ),
  code: ({ className, children }: { className?: string; children?: ReactNode }) => {
    // Block code arrives wrapped in <pre>; only inline code gets the chip treatment here.
    const isBlock = /language-/.test(className ?? '')
    if (isBlock) {
      return (
        <code className="font-mono text-mono-sm text-light-on-surface break-words">{children}</code>
      )
    }
    return (
      <code className="font-mono text-mono-xs px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface">
        {children}
      </code>
    )
  },
  pre: ({ children }: { children?: ReactNode }) => (
    <pre className="font-mono text-mono-sm text-light-on-surface bg-light-surface-container-low p-gutter-lg rounded-md overflow-x-auto whitespace-pre-wrap">
      {children}
    </pre>
  ),
  blockquote: MarkdownBlockquote,
  table: ({ children }: { children?: ReactNode }) => (
    <div className="rounded-md border border-light-outline-variant overflow-hidden">
      <table className="w-full text-left border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }: { children?: ReactNode }) => (
    <thead className="bg-light-surface-container-low">{children}</thead>
  ),
  th: ({ children }: { children?: ReactNode }) => (
    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant border-b border-light-outline-variant">
      {children}
    </th>
  ),
  tr: ({ children }: { children?: ReactNode }) => (
    <tr className="border-b border-light-outline-variant last:border-b-0">{children}</tr>
  ),
  td: ({ children }: { children?: ReactNode }) => (
    <td
      className={cx(
        'px-gutter-md py-gutter-sm',
        // First column is the metric label, the rest are values — expressed as `first:` so the
        // styling needs no mdast node internals. Matches code.html:383.
        'font-mono text-mono-sm text-light-on-surface tabular-nums',
        'first:font-body first:text-body-sm first:text-light-on-surface-variant',
      )}
    >
      {children}
    </td>
  ),
  strong: ({ children }: { children?: ReactNode }) => (
    <strong className="font-semibold text-light-on-surface">{children}</strong>
  ),
  em: ({ children }: { children?: ReactNode }) => <em className="italic">{children}</em>,
}

/** Frontmatter key cards, with `tags` rendered as a chip row (`code.html:339-351`). */
const FrontmatterPanel: FC<{
  metadata: Readonly<Record<string, string>>
  status: string
  loading?: boolean
  onPickFile: (file: File) => void
}> = ({ metadata, status, loading = false, onPickFile }) => {
  const entries = Object.entries(metadata)

  return (
    <PanelRail ariaLabel="YAML Frontmatter Metadata">
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <h2 className="font-headline text-title-md text-light-on-surface">Frontmatter</h2>
          <p className="font-mono text-mono-xs text-light-on-surface-variant mt-0.5">
            Pure YAML metadata
          </p>
        </div>
        <Chip>{loading ? 'Loading…' : status}</Chip>
      </div>

      <div
        id="frontmatter-list"
        className="flex-1 overflow-y-auto panel-scroll flex flex-col gap-gutter-sm pr-0.5"
      >
        {entries.map(([key, value]) => {
          if (key === 'tags') {
            const tags = parseTagList(value).slice(0, 10)
            return (
              <div key={key} className="rounded bg-light-surface-container-low p-gutter-sm flex flex-col gap-1">
                <span className="font-mono text-mono-xs text-light-on-surface-variant">{key}</span>
                <div className="flex flex-wrap gap-1">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="font-mono text-mono-xs px-1.5 py-0.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )
          }
          return (
            <div key={key} className="rounded bg-light-surface-container-low p-gutter-sm flex flex-col gap-0.5">
              <span className="font-mono text-mono-xs text-light-on-surface-variant">{key}</span>
              <span className="font-mono text-mono-sm text-light-on-surface break-words">{value}</span>
            </div>
          )
        })}
        {entries.length === 0 ? (
          <p
            className="font-body text-body-sm text-light-on-surface-variant"
            role={loading ? 'status' : undefined}
            aria-live={loading ? 'polite' : undefined}
          >
            {loading ? 'Loading metadata…' : 'No frontmatter block found — the file opens as plain Markdown.'}
          </p>
        ) : null}
      </div>

      <div className="pt-gutter-xs border-t border-light-outline-variant">
        <label
          data-component-id="button-with-icon"
          data-component-type="button"
          data-component-variant="with-icon"
          className="cursor-pointer w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container transition-colors duration-state-change"
        >
          <Icon name="upload_file" className="text-[16px] text-light-primary" />
          <span data-design-text-token="label-md">Load info.md file</span>
          <input
            type="file"
            accept=".md,.txt"
            className="hidden"
            onChange={(event) => {
              const picked = event.target.files?.[0]
              if (picked) onPickFile(picked)
              event.target.value = ''
            }}
          />
        </label>
      </div>
    </PanelRail>
  )
}

/** Rendered Markdown body plus a raw-source view. */
const MarkdownCard: FC<{ body: string; raw: boolean }> = ({ body, raw }) => (
  <article className="w-full max-w-3xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-[0_8px_24px_-4px_rgba(25,28,35,0.08),0_2px_6px_-1px_rgba(25,28,35,0.04)] flex flex-col gap-gutter-lg self-start">
    {raw ? (
      <pre className="font-mono text-mono-sm text-light-on-surface bg-light-surface-container-low p-gutter-lg rounded-md overflow-x-auto whitespace-pre-wrap">
        {body}
      </pre>
    ) : (
      <div id="markdown-parsed-body" className="flex flex-col gap-gutter-lg">
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
          {body}
        </ReactMarkdown>
      </div>
    )}
  </article>
)

/** Breadcrumb, frontmatter rail, rendered document and section outline for one `info.md`. */
export const MetadataInfoView: FC<MetadataInfoViewProps> = ({
  meta,
  address,
  initialMarkdown,
  isLoading = false,
}) => {
  const project = address ?? meta.designId
  const [rawMarkdown, setRawMarkdown] = useState(initialMarkdown)
  const [raw, setRaw] = useState(false)

  const { metadata, body } = useMemo(() => parseFrontmatter(rawMarkdown), [rawMarkdown])
  const sections = useMemo(() => outlineSections(body), [body])
  const status = metadata.status ?? meta.status

  const crumbs: readonly Crumb[] = [
    { to: '/folders', label: meta.domain, icon: 'folder_open' },
    { to: '/folders', label: meta.platform },
    { to: null, label: 'info.md', icon: 'article' },
  ]

  const pickFile = async (file: File): Promise<void> => {
    setRawMarkdown(await file.text())
  }

  return (
    <div className="relative min-h-screen w-full bg-light-surface stitch-dot-grid">
      <WorkspaceTopBar
        crumbs={crumbs}
        projectAddress={project}
        activeScreen="info"
        tools={
          <PillToggleGroup
            ariaLabel="Markdown rendering mode"
            value={raw ? 'raw' : 'parsed'}
            onChange={(value) => setRaw(value === 'raw')}
            options={[
              { value: 'parsed', label: 'Parsed', icon: 'auto_stories' },
              { value: 'raw', label: 'Raw', icon: 'code' },
            ]}
          />
        }
      />

      <FrontmatterPanel metadata={metadata} status={status} loading={isLoading} onPickFile={pickFile} />

      <main className="pt-20 pb-16 pl-80 pr-80 flex justify-center">
        {isLoading ? (
          <div
            role="status"
            aria-live="polite"
            className="w-full max-w-3xl rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-[0_8px_24px_-4px_rgba(25,28,35,0.08),0_2px_6px_-1px_rgba(25,28,35,0.04)] flex items-center gap-gutter-sm text-light-on-surface-variant self-start"
          >
            <Icon name="hourglass_top" className="text-[18px] text-light-primary" />
            <span className="font-body text-body-md">Loading document…</span>
          </div>
        ) : (
          <MarkdownCard body={body} raw={raw} />
        )}
      </main>

      <PanelRail ariaLabel="Document outline" side="right" variant="action">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-title-md text-light-on-surface">On this page</h2>
          <span className="font-mono text-mono-xs text-light-on-surface-variant tabular-nums">
            {`${sections.length} sections`}
          </span>
        </div>

        <nav aria-label="Markdown sections">
          <ul id="markdown-outline" className="flex flex-col gap-gutter-xs">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="block px-gutter-sm py-1 rounded text-body-sm text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-primary transition-colors duration-state-change"
                >
                  {section.title}
                </a>
              </li>
            ))}
            {sections.length === 0 ? (
              <li className="px-gutter-sm py-1 font-body text-body-sm text-light-on-surface-variant">
                No sections in this document.
              </li>
            ) : null}
          </ul>
        </nav>

        <div className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Open in workspace
          </span>
          <Link
            to="/viewer"
            search={{ project }}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change"
          >
            <Icon name="view_in_ar" />
            Open 3D Viewer
          </Link>
          <Link
            to="/assembly"
            search={{ project }}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container transition-colors duration-state-change"
          >
            <Icon name="view_quilt" className="text-light-primary" />
            Open Assembly Studio
          </Link>
        </div>
      </PanelRail>
    </div>
  )
}
