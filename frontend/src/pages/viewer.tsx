import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { ScreenFallback } from '../components/chrome/ScreenFallback'
import { ViewerWorkspace } from '../features/viewer/ViewerWorkspace'
import { useProjectFiles, useProjectMeta } from '../data/queries'
import { validateProjectSearch } from '../lib/search'
import { fallbackProjectMeta } from '../lib/fallbackMeta'

/**
 * `/viewer` — the STL Visualizer Workspace.
 *
 * The route is the data boundary: it resolves the project's files and metadata, renders the pending
 * and error states, and hands plain props to `ViewerWorkspace`, which owns no fetching of its own.
 * Keying the workspace on `designId` resets scene state per project instead of syncing it in an
 * effect.
 */
export const Route = createFileRoute('/viewer')({
  validateSearch: validateProjectSearch,
  component: ViewerRoute,
})

function ViewerRoute() {
  const { project: address } = Route.useSearch()
  const navigate = useNavigate()
  const files = useProjectFiles(address)
  const meta = useProjectMeta(address)


  if (!address) {
    return (
      <ScreenFallback
        state="error"
        backHref="/folders"
        message="No project selected. Open a project from the folders screen."
      />
    )
  }
  if (files.error || meta.error) {
    const error = files.error ?? meta.error
    return (
      <ScreenFallback
        state="error"
        backHref="/folders"
        message={
          error instanceof Error && error.name === 'NotFoundError'
            ? `No project folder found at ${address}.`
            : undefined
        }
      />
    )
  }

  const allFiles = files.data?.pages.flatMap((page) => page.items) ?? []

  return (
    <ViewerWorkspace
      key={address}
      address={address}
      files={allFiles}
      meta={meta.data ?? fallbackProjectMeta(address)}
      isLoadingFiles={files.isPending}
      hasMoreFiles={files.hasNextPage}
      isLoadingMoreFiles={files.isFetchingNextPage}
      onLoadMoreFiles={() => {
        void files.fetchNextPage()
      }}
      onNavigateFolders={() => {
        void navigate({ to: '/folders' })
      }}
    />
  )
}
