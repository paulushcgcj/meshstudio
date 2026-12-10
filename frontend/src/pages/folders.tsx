import { createFileRoute } from '@tanstack/react-router'
import { ScreenFallback } from '../components/chrome/ScreenFallback'
import { FoldersDirectory } from '../features/folders/FoldersDirectory'
import { useFolder } from '../data/queries'

/**
 * `/folders` — Project Folders Directory, the library entry point.
 *
 * The route loads only the root, to answer "is there a library at all?" and to hand the screen its
 * name; the screen then fetches each folder it navigates into. Both use the same query key for the
 * root, so this is one request served from cache, not a second fetch.
 */
export const Route = createFileRoute('/folders')({
  component: FoldersRoute,
})

function FoldersRoute() {
  const folder = useFolder('')

  if (folder.isPending) return <ScreenFallback state="pending" />
  if (folder.error) {
    return (
      <ScreenFallback
        state="error"
        backHref="/"
        message="The model library could not be listed. Start the service, or unset VITE_API_BASE_URL to use the bundled sample data."
      />
    )
  }

  return <FoldersDirectory rootName={folder.data.name} />
}
