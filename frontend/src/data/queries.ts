/**
 * TanStack Query hooks — the only way screens reach {@link MeshRepository}.
 *
 * Server state lives here, never in `useState` + `useEffect`. The cache key always starts with the
 * resource name and carries `designId`, so switching projects cannot serve a previous project's
 * files. Uploaded `info.md` text is *session* state owned by the screen, not the cache.
 *
 * @module data/queries
 */
import { infiniteQueryOptions, queryOptions, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { repository } from './repository'
import type { ProjectAddress } from './types'
import type {
  AssemblyPlan,
  FolderNode,
  LibrarySearchPage,
  LibrarySearchResult,
  ProjectFile,
  ProjectFilesPage,
  ProjectMeta,
  ProjectSummary,
} from './types'

/** Stable cache keys, exported so invalidation never hand-assembles a tuple. */
export const queryKeys = {
  /** Root-relative folder path; the workspace root keeps its own entry. */
  folder: (path: ProjectAddress) => ['folder', path === '' ? '~' : path] as const,
  project: (address: ProjectAddress) => ['project', address] as const,
  projectMeta: (address: ProjectAddress) => ['project-meta', address] as const,
  files: (address: ProjectAddress) => ['files', address] as const,
  infoMd: (address: ProjectAddress) => ['info-md', address] as const,
  assembly: (address: ProjectAddress) => ['assembly', address] as const,
}

export function folderOptions(path: ProjectAddress = '') {
  return queryOptions({
    queryKey: queryKeys.folder(path),
    queryFn: ({ signal }) => repository.getFolder(path, signal),
  })
}

export function projectOptions(address: ProjectAddress, enabled = true) {
  return queryOptions({
    queryKey: queryKeys.project(address),
    queryFn: ({ signal }) => repository.getProject(address, signal),
    enabled,
  })
}

export function projectMetaOptions(address: ProjectAddress, enabled = true) {
  return queryOptions({
    queryKey: queryKeys.projectMeta(address),
    queryFn: ({ signal }) => repository.getProjectMeta(address, signal),
    enabled,
  })
}

export function filesInfiniteOptions(address: ProjectAddress, enabled = true) {
  return infiniteQueryOptions({
    queryKey: queryKeys.files(address),
    queryFn: ({ signal, pageParam }) =>
      repository.getFiles(address, signal, { cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled,
  })
}

// Back-compat name used internally before pagination.
export const filesOptions = filesInfiniteOptions

export function infoMdOptions(address: ProjectAddress, enabled = true) {
  return queryOptions({
    queryKey: queryKeys.infoMd(address),
    queryFn: ({ signal }) => repository.getInfoMd(address, signal),
    enabled,
  })
}

export function assemblyOptions(address: ProjectAddress, enabled = true) {
  return queryOptions({
    queryKey: queryKeys.assembly(address),
    queryFn: ({ signal }) => repository.getAssembly(address, signal),
    enabled,
  })
}

export const searchQueryKey = (term: string) => ['search', term] as const

/**
 * Library-wide folder search. Only runs for terms of at least two characters; the caller is
 * expected to hand it an already-debounced term.
 */
export function searchOptions(term: string) {
  const key = term.trim().toLowerCase()
  return queryOptions({
    queryKey: searchQueryKey(key),
    queryFn: ({ signal }) => repository.search(key, signal),
    enabled: key.length >= 2,
    staleTime: 60_000,
  })
}

/** Root folder listing. The screen browses children by following each node's own path. */
export function useFolder(path: ProjectAddress = '') {
  return useQuery(folderOptions(path))
}

/** Project summary for one library path. */
export function useProject(address: ProjectAddress) {
  return useQuery(projectOptions(address, Boolean(address)))
}

/** Breadcrumb metadata; screens fall back to the summary while it is in flight. */
export function useProjectMeta(address: ProjectAddress) {
  return useQuery(projectMetaOptions(address, Boolean(address)))
}

/** Paginated file list the viewer overlays selection state on. */
export function useProjectFiles(address: ProjectAddress) {
  return useInfiniteQuery(filesInfiniteOptions(address, Boolean(address)))
}

export function useInfoMd(address: ProjectAddress) {
  return useQuery(infoMdOptions(address, Boolean(address)))
}

export function useAssembly(address: ProjectAddress) {
  return useQuery(assemblyOptions(address, Boolean(address)))
}

/** Library-wide matches for a (debounced) term; disabled below two characters. */
export function useLibrarySearch(term: string) {
  return useQuery(searchOptions(term))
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

export type { AssemblyPlan, FolderNode, LibrarySearchPage, LibrarySearchResult, ProjectFile, ProjectFilesPage, ProjectMeta, ProjectSummary }
