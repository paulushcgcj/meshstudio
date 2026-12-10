import { createFileRoute } from '@tanstack/react-router'
import { ScreenFallback } from '../components/chrome/ScreenFallback'
import { MetadataInfoView } from '../features/info/MetadataInfoView'
import { useInfoMd, useProjectMeta } from '../data/queries'
import { validateProjectSearch } from '../lib/search'
import { fallbackProjectMeta } from '../lib/fallbackMeta'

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
  const { project: address } = Route.useSearch()
  const infoMd = useInfoMd(address)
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
  if (infoMd.error || meta.error) {
    const missing = infoMd.error instanceof Error && infoMd.error.name === 'NotFoundError'
    return (
      <ScreenFallback
        state="error"
        backHref="/folders"
        message={
          missing
            ? `${address} has no info.md. Load one from the folder screen or pick a file.`
            : `No project folder found at ${address}.`
        }
      />
    )
  }

  const isLoading = infoMd.isPending || meta.isPending

  return (
    <MetadataInfoView
      key={`${address}:${isLoading ? 'loading' : 'ready'}`}
      address={address}
      meta={meta.data ?? fallbackProjectMeta(address)}
      initialMarkdown={infoMd.data ?? ''}
      isLoading={isLoading}
    />
  )
}
