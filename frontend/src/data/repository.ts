/**
 * Data-access seam between the screens and wherever their data comes from.
 *
 * Screens depend on {@link MeshRepository} only. Two implementations answer it:
 *
 * - `fixtureRepository` — transcribed Stitch mockup data, the default, needs no server.
 * - `httpRepository` — the Go model service (`backend/`), used automatically when
 *   `VITE_API_BASE_URL` is set.
 *
 * Both are addressed by root-relative library path, not by design id: the real library's folder names
 * are titles that are neither unique nor identifiers. See `ProjectAddress` in `./types`.
 *
 * @module data/repository
 */
import { fixtures } from './fixtures'
import type {
  AssemblyPlan,
  CategoryNode,
  FolderNode,
  LibrarySearchPage,
  LibrarySearchResult,
  MeshFormat,
  ProjectAddress,
  ProjectFile,
  ProjectFilesPage,
  ProjectFilesPageOptions,
  ProjectMeta,
  ProjectSummary,
} from './types'
import { formatFromName, kindFromFormat } from './types'
import { parseFrontmatter } from '../lib/frontmatter'
import { createHttpClient, getJson, getText } from './http/client'
import { resolveApiMode } from './http/env'
import { HttpError } from './http/errors'

/** Thrown when a lookup has no answer; screens render this as an error state, never a crash. */
export class NotFoundError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'NotFoundError'
    this.code = code
  }
}

/** Everything the four screens need from a backend. All reads; no writes in v1. */
export interface MeshRepository {
  /** Folder listing for a path; `''` or `'/'` is the workspace root. One level, lazily. */
  getFolder(path: ProjectAddress, signal?: AbortSignal): Promise<FolderNode>
  /** Summary for one project folder. */
  getProject(address: ProjectAddress, signal?: AbortSignal): Promise<ProjectSummary>
  /** Header/breadcrumb metadata for one project. */
  getProjectMeta(address: ProjectAddress, signal?: AbortSignal): Promise<ProjectMeta>
  /** One page of files inside a project folder. */
  getFiles(
    address: ProjectAddress,
    signal?: AbortSignal,
    options?: ProjectFilesPageOptions,
  ): Promise<ProjectFilesPage>
  /** Raw `info.md` text for a project. */
  getInfoMd(address: ProjectAddress, signal?: AbortSignal): Promise<string>
  /** Declared assembly, or `assembly_not_found`. */
  getAssembly(address: ProjectAddress, signal?: AbortSignal): Promise<AssemblyPlan>
  /** Library-wide folder-name search, bounded by the backend walk budget. */
  search(term: string, signal?: AbortSignal, limit?: number): Promise<LibrarySearchPage>
  /** URL for streaming one file's bytes, used by an STL loader. */
  assetUrl(address: ProjectAddress, fileId: string): string
}

/* ------------------------------------------------------------------ *
 * Fixture implementation
 * ------------------------------------------------------------------ */

/** Normalises `'/a/b'`, `'a/b'` and `''` to one comparable form. */
export function canonical(path: string): string {
  const trimmed = path.trim().replace(/^\/+/, '').replace(/\/+$/, '')
  return trimmed.length === 0 ? '' : `/${trimmed}`
}

/**
 * Addresses that mean the workspace root.
 *
 * The fixture tree's `path` is a breadcrumb for display and begins with a synthetic `Workspace`
 * segment, so it is deliberately not used for addressing. The root is reachable as the empty path
 * or by its own name.
 */
const ROOT_ADDRESS = new Set(['', `/${fixtures.folderTree.name}`])

/** Every category in the tree, indexed by path, so any nesting depth resolves. */
const categoryByPath: ReadonlyMap<string, CategoryNode> = (() => {
  const map = new Map<string, CategoryNode>()
  const walk = (nodes: readonly CategoryNode[]): void => {
    for (const node of nodes) {
      map.set(canonical(node.path), node)
      walk(node.children.categories)
    }
  }
  walk(fixtures.folderTree.categories)
  return map
})()

/** Project summaries indexed by path; a project reachable through two folders has two addresses. */
const summaryByPath: ReadonlyMap<string, ProjectSummary> = (() => {
  const map = new Map<string, ProjectSummary>()
  const put = (projects: readonly ProjectSummary[]): void => {
    for (const project of projects) map.set(canonical(project.path), project)
  }
  put(fixtures.folderTree.projects)
  for (const category of categoryByPath.values()) put(category.children.projects)
  return map
})()

/** Flows a `domain: ['3d-printing']` value down to the single segment the breadcrumbs show. */
function firstDomain(value: string | undefined): string | undefined {
  if (!value) return undefined
  const cleaned = value.replace(/[[\]'"]/g, '').split(',')[0]?.trim()
  return cleaned ? cleaned : undefined
}

function requireSummary(address: ProjectAddress): ProjectSummary {
  const summary = summaryByPath.get(canonical(address))
  if (!summary) {
    throw new NotFoundError('project_not_found', `no project folder at ${address}`)
  }
  return summary
}

function fixtureFolder(path: ProjectAddress): FolderNode {
  const key = canonical(path)
  if (key === '' || ROOT_ADDRESS.has(key)) return fixtures.folderTree
  const category = categoryByPath.get(key)
  if (!category) {
    throw new NotFoundError('folder_not_found', `no folder at ${path}`)
  }
  return {
    id: category.id,
    name: category.name,
    path: category.path.split('/').filter(Boolean),
    categories: category.children.categories,
    projects: category.children.projects,
  }
}

/**
 * Reads frontmatter from the sample document rather than duplicating it, so an uploaded file and a
 * fixture cannot disagree about the same design. Projects with no saved `info.md` fall back to the
 * directory summary, which is what the service does too.
 */
function fixtureMeta(address: ProjectAddress): ProjectMeta {
  const summary = requireSummary(address)
  const { metadata } = parseFrontmatter(fixtures.sampleInfoMd)
  const isFeatured = summary.designId === fixtures.featuredDesignId

  return {
    designId: summary.designId,
    title: (isFeatured ? metadata.source_title : undefined) ?? summary.title,
    // The service flattens this; fixtures must match, or the breadcrumb shows "['3d-printing']".
    domain: firstDomain(metadata.domain) ?? '3d-printing',
    platform: (isFeatured ? metadata.source_platform : undefined) ?? summary.platform,
    author: summary.author,
    updated: summary.updated,
    status: summary.status,
    instanceId: isFeatured ? metadata.instance_id : undefined,
    sourceUrl: isFeatured ? metadata.source_url : undefined,
  }
}

/** Delays like a real round trip so loading states are exercised rather than theoretical. */
function defer<T>(value: () => T, ms = 120): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(value())
      } catch (error) {
        reject(error)
      }
    }, ms)
  })
}

/** Minimal `info.md` for fixture projects that have no sample text. */
function synthInfoMd(summary: ProjectSummary): string {
  return `---
type: source
status: ${summary.status}
domain: ['3d-printing']
source_platform: ${summary.platform}
source_title: "${summary.title}"
source_author: "${summary.author}"
updated: "${summary.updated}"
design_id: ${summary.designId}
tags: [${summary.tags.map((tag) => `"${tag}"`).join(', ')}]
---

# ${summary.title}

Imported from **${summary.platform}** by ${summary.author}, last updated ${summary.updated}.

| Metric | Value |
|---|---|
| Files | ${summary.fileCount} |
| 3D models | ${summary.stlCount} |
| Size | ${summary.sizeMB.toFixed(1)} MB |

No description was captured for this folder.`
}

function parseCursor(cursor: string | undefined): number {
  if (cursor === undefined || cursor === '') return 0
  const value = Number(cursor)
  if (!Number.isInteger(value) || value < 0 || String(value) !== cursor) {
    throw new Error(`invalid cursor: ${cursor}`)
  }
  return value
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined) return 10
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
    throw new Error(`invalid limit: ${String(limit)}`)
  }
  return limit
}

function isRenderableModelFormat(format: MeshFormat): boolean {
  // BLEND/SCAD have no browser parsers; the backend serves them as GLB/STL
  // conversions, and the asset endpoint answers 501 (surfaced as a load
  // error) without a converter.
  return (
    format === 'stl' ||
    format === 'obj' ||
    format === '3mf' ||
    format === 'glb' ||
    format === 'gltf' ||
    format === 'blend' ||
    format === 'scad'
  )
}

function normalizeRenderable(file: ProjectFile): ProjectFile {
  const renderable = file.kind === 'model' && isRenderableModelFormat(file.format)
  return file.renderable === renderable ? file : { ...file, renderable }
}

/**
 * Library-wide name match over the fixture tree. Mirrors the service: categories and projects by
 * case-insensitive substring, projects first, bounded by the same default limit.
 */
function fixtureSearch(term: string, limit: number): LibrarySearchPage {
  const needle = term.trim().toLowerCase()
  const items: LibrarySearchResult[] = []
  if (needle.length < 2) return { items, truncated: false }

  const projects: LibrarySearchResult[] = []
  for (const [key, summary] of summaryByPath) {
    if (summary.title.toLowerCase().includes(needle)) {
      projects.push({ kind: 'project', name: summary.title, path: key, project: summary })
    }
  }
  const categories: LibrarySearchResult[] = []
  for (const [key, category] of categoryByPath) {
    if (key !== '' && category.name.toLowerCase().includes(needle)) {
      categories.push({ kind: 'category', name: category.name, path: key })
    }
  }

  const combined = [...projects, ...categories]
  return { items: combined.slice(0, limit), truncated: combined.length > limit }
}

export const fixtureRepository: MeshRepository = {
  getFolder: (path) => defer(() => fixtureFolder(path)),
  getProject: (address) => defer(() => requireSummary(address)),
  getProjectMeta: (address) => defer(() => fixtureMeta(address)),
  getFiles: (address, _signal, options) =>
    defer(() => {
      const files = fixtures.filesFor(requireSummary(address).designId).map(normalizeRenderable)
      const offset = parseCursor(options?.cursor)
      const limit = clampLimit(options?.limit)
      const items = files.slice(offset, offset + limit)
      const nextOffset = offset + items.length
      return {
        items,
        nextCursor: nextOffset < files.length ? String(nextOffset) : null,
        total: null,
        truncated: false,
      }
    }),
  getInfoMd: (address) =>
    defer(() => {
      const summary = requireSummary(address)
      if (!summary.hasInfoMd) {
        throw new NotFoundError('info_not_found', `${address} has no info.md`)
      }
      return summary.designId === fixtures.featuredDesignId
        ? fixtures.sampleInfoMd
        : synthInfoMd(summary)
    }),
  getAssembly: (address) =>
    defer(() => {
      const summary = requireSummary(address)
      if (summary.designId !== fixtures.assemblyPlan.designId) {
        throw new NotFoundError('assembly_not_found', `${address} declares no assembly`)
      }
      return fixtures.assemblyPlan
    }),
  search: (term, _signal, limit) => defer(() => fixtureSearch(term, limit ?? 10)),
  assetUrl: (address, fileId) =>
    `/api/v1/project/asset?path=${encodeURIComponent(address)}&file=${encodeURIComponent(fileId)}`,
}

/* ------------------------------------------------------------------ *
 * HTTP implementation
 * ------------------------------------------------------------------ */

/** Server file shape; `sizeMB` and any future field are ignored rather than trusted. */
interface WireFile {
  readonly id: string
  readonly name: string
  readonly kind?: string
  readonly format?: string
  readonly sizeBytes?: number
  readonly renderable?: boolean
  readonly triangleCount?: number
  readonly vertexCount?: number
  readonly boundingBoxMm?: { x: number; y: number; z: number }
  readonly widthPx?: number
  readonly heightPx?: number
}

/** Server envelope for paginated project files. */
interface WireProjectFilesPage {
  readonly items?: readonly WireFile[]
  readonly nextCursor?: string | null
  readonly total?: number | null
  readonly truncated?: boolean
}

/**
 * Re-derives `format`, `kind` and `renderable` from the filename instead of trusting the payload.
 * The fixtures labelled `.3mf` and `.glb` files as `stl`, and a client that renders whatever the
 * server labels can be handed bytes `STLLoader` cannot parse.
 */
function normalizeFile(wire: WireFile): ProjectFile {
  const format = formatFromName(wire.name)
  const kind = kindFromFormat(format)
  return {
    id: wire.id,
    name: wire.name,
    kind,
    format,
    sizeBytes: wire.sizeBytes ?? 0,
    renderable: kind === 'model' && isRenderableModelFormat(format),
    ...(wire.triangleCount === undefined ? {} : { triangleCount: wire.triangleCount }),
    ...(wire.vertexCount === undefined ? {} : { vertexCount: wire.vertexCount }),
    ...(wire.boundingBoxMm === undefined ? {} : { boundingBoxMm: wire.boundingBoxMm }),
    ...(wire.widthPx === undefined ? {} : { widthPx: wire.widthPx }),
    ...(wire.heightPx === undefined ? {} : { heightPx: wire.heightPx }),
  }
}

/** Fills the empty strings a folder without `info.md` produces, so breadcrumbs stay readable. */
function completeMeta(meta: ProjectMeta, summary: ProjectSummary): ProjectMeta {
  return {
    ...meta,
    title: meta.title || summary.title,
    domain: meta.domain || summary.platform,
    platform: meta.platform || summary.platform,
    author: meta.author || 'Unknown author',
    updated: meta.updated || summary.updated,
  }
}

const NOT_FOUND_CODES = new Set(['info_not_found', 'assembly_not_found', 'project_not_found', 'folder_not_found'])

/** Maps transport HTTP failures to the domain errors the screens switch on. */
function toDomainError(error: unknown, fallbackCode: string): never {
  if (error instanceof HttpError) {
    const body = error.body
    const code =
      body && typeof body === 'object' && typeof (body as { code?: unknown }).code === 'string'
        ? ((body as { code: string }).code)
        : error.status === 404
          ? fallbackCode
          : 'internal'
    const detail =
      body && typeof body === 'object' && typeof (body as { detail?: unknown }).detail === 'string'
        ? ((body as { detail: string }).detail)
        : error.message
    if (NOT_FOUND_CODES.has(code) || (error.status === 404 && code === fallbackCode)) {
      throw new NotFoundError(code, detail)
    }
    throw new HttpError({ status: error.status, statusText: error.statusText, url: error.url, body, message: detail })
  }
  throw error
}

/**
 * The Go model service.
 *
 * `base` is normally empty, so requests are same-origin `/api/v1/...` and reach the service through
 * the Vite proxy in dev and preview without any CORS configuration.
 */
export function createHttpRepository(base = ''): MeshRepository {
  const client = createHttpClient(base)
  // Every address is canonicalised before it becomes a query parameter: the service compares
  // root-relative paths, and `/a/b`, `a/b` and `/a/b/` must not produce three cache entries.
  const at = (address: ProjectAddress) => canonical(address)

  const get = async <T>(
    path: string,
    params: Record<string, string | undefined>,
    fallbackCode: string,
    signal?: AbortSignal,
  ): Promise<T> => {
    try {
      return await getJson<T>(client, path, params, signal)
    } catch (error) {
      toDomainError(error, fallbackCode)
    }
  }

  return {
    getFolder: (path, signal) =>
      get<FolderNode>('/api/v1/folders', { path: at(path) }, 'folder_not_found', signal).then((node) => ({
        ...node,
        path: node.path ?? [],
      })),
    getProject: (address, signal) =>
      get<ProjectSummary>('/api/v1/project', { path: at(address) }, 'project_not_found', signal),
    getProjectMeta: async (address, signal) => {
      // The service returns empty domain/author for a folder with no info.md, so the summary fills
      // the breadcrumb rather than every screen having to special-case missing metadata.
      const [meta, summary] = await Promise.all([
        get<ProjectMeta>('/api/v1/project/meta', { path: at(address) }, 'project_not_found', signal),
        get<ProjectSummary>('/api/v1/project', { path: at(address) }, 'project_not_found', signal),
      ])
      return completeMeta(meta, summary)
    },
    getFiles: (address, signal, options) =>
      get<WireProjectFilesPage>(
        '/api/v1/project/files',
        {
          path: at(address),
          limit: options?.limit === undefined ? undefined : String(options.limit),
          cursor: options?.cursor,
        },
        'project_not_found',
        signal,
      ).then((page) => ({
        items: (page.items ?? []).map(normalizeFile),
        nextCursor: page.nextCursor ?? null,
        total: page.total ?? null,
        truncated: page.truncated ?? false,
      })),
    getInfoMd: async (address, signal) => {
      try {
        return await getText(client, '/api/v1/project/info', { path: at(address) }, signal)
      } catch (error) {
        toDomainError(error, 'info_not_found')
      }
    },
    getAssembly: (address, signal) =>
      get<AssemblyPlan>('/api/v1/project/assembly', { path: at(address) }, 'assembly_not_found', signal),
    search: (term, signal, limit) =>
      get<{ items?: readonly LibrarySearchResult[]; truncated?: boolean }>(
        '/api/v1/search',
        { q: term, limit: limit === undefined ? undefined : String(limit) },
        'invalid_query',
        signal,
      ).then((page) => ({ items: page.items ?? [], truncated: page.truncated ?? false })),
    assetUrl: (address, fileId) =>
      `${base}/api/v1/project/asset?path=${encodeURIComponent(at(address))}&file=${encodeURIComponent(fileId)}`,
  }
}

/* ------------------------------------------------------------------ *
 * Selection
 * ------------------------------------------------------------------ */

const apiMode = resolveApiMode(import.meta.env.VITE_API_BASE_URL)

export const repository: MeshRepository =
  apiMode.mode === 'fixture' ? fixtureRepository : createHttpRepository(apiMode.baseUrl)
