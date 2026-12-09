/**
 * TanStack Query hooks — the only way screens reach {@link MeshRepository}.
 *
 * Server state lives here, never in `useState` + `useEffect`. The cache key always starts with the
 * resource name and carries `designId`, so switching projects cannot serve a previous project's
 * files. Uploaded `info.md` text is *session* state owned by the screen, not the cache.
 *
 * @module data/queries
 */
import { queryOptions, useQuery } from '@tanstack/react-query'
import { repository } from './repository'
import type {
  AssemblyPlan,
  FolderNode,
  ProjectFile,
  ProjectMeta,
  ProjectSummary,
} from './types'

/** Stable cache keys, exported so invalidation never hand-assembles a tuple. */
export const queryKeys = {
  folder: (trail: readonly string[]) => ['folder', trail.join('/') || '~'] as const,
  project: (designId: string) => ['project', designId] as const,
  projectMeta: (designId: string) => ['project-meta', designId] as const,
  files: (designId: string) => ['files', designId] as const,
  infoMd: (designId: string) => ['info-md', designId] as const,
  assembly: (designId: string) => ['assembly', designId] as const,
}

export function folderOptions(trail: readonly string[]) {
  return queryOptions({
    queryKey: queryKeys.folder(trail),
    queryFn: () => repository.getFolder(trail),
  })
}

export function projectOptions(designId: string) {
  return queryOptions({
    queryKey: queryKeys.project(designId),
    queryFn: () => repository.getProject(designId),
  })
}

export function projectMetaOptions(designId: string) {
  return queryOptions({
    queryKey: queryKeys.projectMeta(designId),
    queryFn: () => repository.getProjectMeta(designId),
  })
}

export function filesOptions(designId: string) {
  return queryOptions({
    queryKey: queryKeys.files(designId),
    queryFn: () => repository.getFiles(designId),
  })
}

export function infoMdOptions(designId: string) {
  return queryOptions({
    queryKey: queryKeys.infoMd(designId),
    queryFn: () => repository.getInfoMd(designId),
  })
}

export function assemblyOptions(designId: string) {
  return queryOptions({
    queryKey: queryKeys.assembly(designId),
    queryFn: () => repository.getAssembly(designId),
  })
}

export function useFolder(trail: readonly string[]) {
  return useQuery(folderOptions(trail))
}

export function useProject(designId: string) {
  return useQuery(projectOptions(designId))
}

/** Breadcrumb metadata; the screens fall back to the summary while it is in flight. */
export function useProjectMeta(designId: string) {
  return useQuery(projectMetaOptions(designId))
}

/** File list plus the selection state the screens overlay on it. */
export function useProjectFiles(designId: string) {
  return useQuery(filesOptions(designId))
}

export function useInfoMd(designId: string) {
  return useQuery(infoMdOptions(designId))
}

export function useAssembly(designId: string) {
  return useQuery(assemblyOptions(designId))
}

/** Narrowed view of a query result a screen can switch on without repeating the union. */
export type QueryResult<T> =
  | { readonly status: 'pending' }
  | { readonly status: 'error'; readonly error: unknown }
  | { readonly status: 'success'; readonly data: T }

export function describeResult<T>(query: {
  readonly isPending: boolean
  readonly error: Error | null
  readonly data: T | undefined
}): QueryResult<T> {
  if (query.isPending) return { status: 'pending' }
  if (query.error) return { status: 'error', error: query.error }
  return { status: 'success', data: query.data as T }
}

export type { AssemblyPlan, FolderNode, ProjectFile, ProjectMeta, ProjectSummary }
