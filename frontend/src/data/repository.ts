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
  ProjectAddress,
  ProjectFile,
  ProjectMeta,
  ProjectSummary,
} from './types'
import { formatFromName, kindFromFormat } from './types'
import { parseFrontmatter } from '../lib/frontmatter'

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
  getFolder(path: ProjectAddress): Promise<FolderNode>
  /** Summary for one project folder. */
  getProject(address: ProjectAddress): Promise<ProjectSummary>
  /** Header/breadcrumb metadata for one project. */
  getProjectMeta(address: ProjectAddress): Promise<ProjectMeta>
  /** Files inside a project folder. */
  getFiles(address: ProjectAddress): Promise<readonly ProjectFile[]>
  /** Raw `info.md` text for a project. */
  getInfoMd(address: ProjectAddress): Promise<string>
  /** Declared assembly, or `assembly_not_found`. */
  getAssembly(address: ProjectAddress): Promise<AssemblyPlan>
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

export const fixtureRepository: MeshRepository = {
  getFolder: (path) => defer(() => fixtureFolder(path)),
  getProject: (address) => defer(() => requireSummary(address)),
  getProjectMeta: (address) => defer(() => fixtureMeta(address)),
  getFiles: (address) => defer(() => fixtures.filesFor(requireSummary(address).designId)),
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
    renderable: kind === 'model' && format === 'stl',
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

async function readProblem(response: Response, address: string): Promise<never> {
  const fallbackCode = response.status === 404 ? 'project_not_found' : 'internal'
  let code = fallbackCode
  let detail = `${response.status} ${response.statusText} from ${address}`
  try {
    const body = (await response.json()) as { code?: string; detail?: string }
    if (typeof body.code === 'string') code = body.code
    if (typeof body.detail === 'string') detail = body.detail
  } catch {
    // A non-JSON error body (proxy timeout, static server 404) still maps to a usable failure.
  }
  throw code === 'info_not_found' || code === 'assembly_not_found' || code === 'project_not_found'
    ? new NotFoundError(code, detail)
    : new Error(detail)
}

/** GET + JSON, translating the service's problem+json failures into typed errors. */
async function requestJson<T>(url: string, params: Record<string, string | undefined>): Promise<T> {
  const target = new URL(url, globalThis.location.origin)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') target.searchParams.set(key, value)
  }
  const response = await fetch(target)
  if (!response.ok) await readProblem(response, target.pathname + target.search)
  return (await response.json()) as T
}

/**
 * The Go model service.
 *
 * `base` is normally empty, so requests are same-origin `/api/v1/...` and reach the service through
 * the Vite proxy in dev and preview without any CORS configuration.
 */
export function createHttpRepository(base = ''): MeshRepository {
  // Every address is canonicalised before it becomes a query parameter: the service compares
  // root-relative paths, and `/a/b`, `a/b` and `/a/b/` must not produce three cache entries.
  const at = (address: ProjectAddress) => canonical(address)

  return {
    getFolder: (path) =>
      requestJson<FolderNode>(`${base}/api/v1/folders`, { path: at(path) })
        .then((node) => ({ ...node, path: node.path ?? [] })),
    getProject: (address) =>
      requestJson<ProjectSummary>(`${base}/api/v1/project`, { path: at(address) }),
    getProjectMeta: async (address) => {
      // The service returns empty domain/author for a folder with no info.md, so the summary fills
      // the breadcrumb rather than every screen having to special-case missing metadata.
      const [meta, summary] = await Promise.all([
        requestJson<ProjectMeta>(`${base}/api/v1/project/meta`, { path: at(address) }),
        requestJson<ProjectSummary>(`${base}/api/v1/project`, { path: at(address) }),
      ])
      return completeMeta(meta, summary)
    },
    getFiles: (address) =>
      requestJson<readonly WireFile[]>(`${base}/api/v1/project/files`, { path: at(address) }).then(
        (files) => files.map(normalizeFile),
      ),
    getInfoMd: (address) => fetchInfoMd(base, at(address)),
    getAssembly: (address) =>
      requestJson<AssemblyPlan>(`${base}/api/v1/project/assembly`, { path: at(address) }),
    assetUrl: (address, fileId) =>
      `${base}/api/v1/project/asset?path=${encodeURIComponent(at(address))}&file=${encodeURIComponent(fileId)}`,
  }
}

/** Raw markdown over `text/markdown`; the error body is problem+json, so it is read separately. */
async function fetchInfoMd(base: string, address: ProjectAddress): Promise<string> {
  const url = `${base}/api/v1/project/info?path=${encodeURIComponent(address)}`
  const response = await fetch(url)
  if (!response.ok) await readProblem(response, url)
  return response.text()
}

/* ------------------------------------------------------------------ *
 * Selection
 * ------------------------------------------------------------------ */

/**
 * Which data source the screens use.
 *
 * `VITE_API_BASE_URL` selects the Go model service; leaving it unset keeps the bundled fixtures.
 *
 * Use `/` for same-origin requests through the dev or preview proxy. Deliberately not "an empty
 * string means same-origin": Vite drops empty env values entirely, so `VITE_API_BASE_URL=` is
 * indistinguishable from not setting it and would silently keep the fixtures. Because the value is
 * inlined at build time, it must be present when `vite build` runs, not when the bundle is served.
 */
const apiBase = import.meta.env.VITE_API_BASE_URL

/** Normalises the documented "same-origin" spellings to a blank prefix. */
function resolveBase(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  const trimmed = value.trim()
  if (trimmed === '' || trimmed === '/') return ''
  return trimmed.replace(/\/+$/, '')
}

const base = resolveBase(apiBase)

export const repository: MeshRepository =
  base === undefined ? fixtureRepository : createHttpRepository(base)
