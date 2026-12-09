/**
 * Data-access seam between the screens and wherever their data comes from.
 *
 * Screens depend on {@link MeshRepository} only. `fixtureRepository` answers it today from
 * transcribed Stitch data; an HTTP implementation matching
 * `10-topics/backend-api-contract.md` can be swapped in without editing a component.
 *
 * @module data/repository
 */
import { fixtures } from './fixtures'
import type {
  AssemblyPlan,
  FolderNode,
  ProjectFile,
  ProjectMeta,
  ProjectSummary,
} from './types'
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
  /** Folder node for a breadcrumb trail; empty array = workspace root. */
  getFolder(trail: readonly string[]): Promise<FolderNode>
  /** Summary for one project folder. */
  getProject(designId: string): Promise<ProjectSummary>
  /** Header/breadcrumb metadata for one project. */
  getProjectMeta(designId: string): Promise<ProjectMeta>
  /** Files inside a project folder. */
  getFiles(designId: string): Promise<readonly ProjectFile[]>
  /** Raw `info.md` text for a project. */
  getInfoMd(designId: string): Promise<string>
  /** Declared assembly, or `assembly_not_found`. */
  getAssembly(designId: string): Promise<AssemblyPlan>
}

/** Resolves the folder node addressed by a category trail. */
function folderFromTrail(trail: readonly string[]): FolderNode {
  if (trail.length === 0) return fixtures.folderTree
  const category = fixtures.categoryIndex.get(trail[trail.length - 1])
  if (!category) {
    throw new NotFoundError('folder_not_found', `no category folder for trail /${trail.join('/')}`)
  }
  return {
    id: category.id,
    name: category.name,
    path: [...fixtures.folderTree.path, category.name],
    categories: category.children.categories,
    projects: category.children.projects,
  }
}

function requireProject(designId: string): ProjectSummary {
  const summary = fixtures.projectIndex.get(designId)
  if (!summary) {
    throw new NotFoundError('project_not_found', `no project folder named ${designId}`)
  }
  return summary
}

/**
 * Reads every field from a project's `info.md` frontmatter rather than duplicating it, so an
 * uploaded file and a fixture cannot report different titles for the same design.
 */
function metaFromInfo(designId: string): ProjectMeta {
  const summary = requireProject(designId)
  if (designId === fixtures.featuredDesignId) return fixtures.featuredMeta

  const { metadata } = parseFrontmatter(fixtures.sampleInfoMd)
  return {
    designId,
    title: summary.title,
    domain: (metadata.domain ?? summary.platform).replace(/[[\]'"]/g, '').split(',')[0].trim(),
    platform: metadata.source_platform ?? summary.platform,
    author: metadata.source_author ?? summary.author,
    updated: metadata.updated ?? summary.updated,
    status: summary.status,
    instanceId: metadata.instance_id,
    sourceUrl: metadata.source_url,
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

/** The implementation the app ships with until the Go service lands. */
export const fixtureRepository: MeshRepository = {
  getFolder: (trail) => defer(() => folderFromTrail(trail)),
  getProject: (designId) => defer(() => requireProject(designId)),
  getProjectMeta: (designId) => defer(() => metaFromInfo(designId)),
  getFiles: (designId) => defer(() => fixtures.filesFor(designId)),
  getInfoMd: (designId) =>
    defer(() => {
      const summary = requireProject(designId)
      if (!summary.hasInfoMd) {
        throw new NotFoundError('info_not_found', `${designId} has no info.md`)
      }
      if (designId === fixtures.featuredDesignId) return fixtures.sampleInfoMd
      return synthInfoMd(summary)
    }),
  getAssembly: (designId) =>
    defer(() => {
      if (designId !== fixtures.assemblyPlan.designId) {
        throw new NotFoundError('assembly_not_found', `${designId} declares no assembly`)
      }
      return fixtures.assemblyPlan
    }),
}

/** Minimal `info.md` for fixture projects that have no sample text. */
function synthInfoMd(summary: ProjectSummary): string {
  return `---
type: source
status: ${summary.status}
domain: ['${summary.platform === 'local-cad' ? '3d-printing' : '3d-printing'}']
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

/** Selected implementation. Replace this one line to point the app at the Go backend. */
export const repository: MeshRepository = fixtureRepository
