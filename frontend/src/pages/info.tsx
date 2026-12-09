import { createFileRoute } from '@tanstack/react-router'
import { ScreenFallback } from '../components/chrome/ScreenFallback'
import { MetadataInfoView } from '../features/info/MetadataInfoView'
import { useInfoMd, useProjectMeta } from '../data/queries'
import { validateProjectSearch } from '../lib/search'

/**
 * `/info` — Metadata & Info Panel View.
 *
 * Loads the project's raw `info.md` plus its metadata. Projects without an `info.md` answer
 * `info_not_found` in the contract, so this route shows a recoverable error rather than an empty
 * document.
 */
export const Route = createFileRoute('/info')({
  validateSearch: validateProjectSearch,
  component: InfoRoute,
})

function InfoRoute() {
  const { project: designId } = Route.useSearch()
  const infoMd = useInfoMd(designId)
  const meta = useProjectMeta(designId)

  if (infoMd.isPending || meta.isPending) return <ScreenFallback state="pending" />
  if (infoMd.error || meta.error) {
    const missing = infoMd.error instanceof Error && infoMd.error.name === 'NotFoundError'
    return (
      <ScreenFallback
        state="error"
        backHref="/folders"
        message={
          missing
            ? `${designId} has no info.md. Load one from the folder screen or pick a file.`
            : `No project folder named ${designId}.`
        }
      />
    )
  }

  return (
    <MetadataInfoView
      key={designId}
      designId={designId}
      meta={meta.data}
      initialMarkdown={infoMd.data}
    />
  )
}
