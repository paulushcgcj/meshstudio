import { createFileRoute } from '@tanstack/react-router'
import { ScreenFallback } from '../components/chrome/ScreenFallback'
import { FoldersDirectory } from '../features/folders/FoldersDirectory'
import { useFolder } from '../data/queries'

/**
 * `/folders` — Project Folders Directory, the library entry point.
 *
 * The screen browses the whole tree client-side (trail, search, filters) exactly as the source does,
 * so the route loads only the root node.
 */
export const Route = createFileRoute('/folders')({
  component: FoldersRoute,
})

function FoldersRoute() {
  const folder = useFolder([])

  if (folder.isPending) return <ScreenFallback state="pending" />
  if (folder.error) {
    return <ScreenFallback state="error" backHref="/" message="The folder library is unavailable." />
  }

  return <FoldersDirectory tree={folder.data} />
}
