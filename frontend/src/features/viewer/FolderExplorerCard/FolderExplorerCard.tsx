import type { FC } from 'react'
import { useEffect, useRef } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { cx } from '../../../lib/cx'
import { Chip } from '../../../components/ui/Chip'
import { Icon } from '../../../components/ui/Icon'
import { PanelRail } from '../../../components/ui/PanelRail'
import { StatGrid } from '../../../components/ui/StatGrid'
import type { ProjectFile, ProjectMeta } from '../../../data/types'
import { toDisplayMB } from '../../../data/types'

/**
 * Left rail: folder metadata and the file list that drives scene visibility.
 *
 * Source: `FolderExplorerCard` (`stitch/stl_visualizer_workspace/code.html:423-491`). The header
 * path, the four metadata stats, the `N files` chip, the two-line rows and the `Load info.md` footer
 * are all reproduced; the row click handler keeps the source's image/model split (`:589-596`).
 */
export interface FolderExplorerCardProps {
  readonly meta: ProjectMeta
  readonly files: readonly ProjectFile[]
  readonly selectedIds: ReadonlySet<string>
  readonly activeImageId: string | null
  readonly onSelectFile: (file: ProjectFile) => void
  readonly onLoadInfoMdFile: (file: File) => void
  readonly isLoadingFiles?: boolean
  readonly hasNextPage?: boolean
  readonly isFetchingNextPage?: boolean
  readonly onLoadMore?: () => void
}

/**
 * Formats the two-line metric row the source shows per file kind.
 *
 * Exhaustive by design: every kind is named, so a kind added to `FileKind` fails the build here
 * instead of silently falling through to the triangle readout and labelling an archive "0 tris".
 */
function detailFor(file: ProjectFile): string {
  const size = `${toDisplayMB(file.sizeBytes).toFixed(1)} MB`

  switch (file.kind) {
    case 'image':
      // webp dimensions are not reported by the service, so an absent extent reads as `?`.
      return `${file.widthPx ?? '?'} × ${file.heightPx ?? '?'} px · ${size}`
    case 'document':
      return `${file.format} · ${size}`
    case 'archive':
      return `bundle · ${size}`
    case 'model': {
      if (!file.renderable) return `${file.format} · not viewable · ${size}`
      const tris = file.triangleCount ?? 0
      return `${tris.toLocaleString('en-US')} tris · ${size}`
    }
  }
}

/** Leading glyph per kind; likewise exhaustive, so new kinds cannot inherit the wrong icon. */
function iconFor(file: ProjectFile): string {
  switch (file.kind) {
    case 'image':
      return 'image'
    case 'document':
      return 'description'
    case 'archive':
      return 'folder_zip'
    case 'model':
      return 'view_in_ar'
  }
}

/** Floating project folder panel with a multi-select file list. */
export const FolderExplorerCard: FC<FolderExplorerCardProps> = ({
  meta,
  files,
  selectedIds,
  activeImageId,
  onSelectFile,
  onLoadInfoMdFile,
  isLoadingFiles = false,
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
}) => {
  const totalMB = files.reduce((sum, file) => sum + toDisplayMB(file.sizeBytes), 0)
  const scrollRef = useRef<HTMLDivElement>(null)
  // The React Compiler warning is about memoizing useVirtualizer's return; the
  // virtualizer is consumed in-render only (getVirtualItems/scrollToIndex), so
  // no function-valued state crosses into memoized components.
  // eslint-disable-next-line react-hooks/incompatible-library
  const rowVirtualizer = useVirtualizer({
    count: files.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 60,
    overscan: 8,
  })
  const virtualItems = rowVirtualizer.getVirtualItems()

  useEffect(() => {
    const last = virtualItems[virtualItems.length - 1]
    if (!last) return
    if (last.index >= files.length - 1 && hasNextPage && !isFetchingNextPage && onLoadMore) {
      onLoadMore()
    }
  }, [virtualItems, files.length, hasNextPage, isFetchingNextPage, onLoadMore])

  return (
    <PanelRail ariaLabel="Project folder explorer">
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0">
          <h1
            data-design-text-token="title-md"
            className="font-headline text-title-md text-light-on-surface"
          >
            {meta.title}
          </h1>
          <p
            data-design-text-token="mono-xs"
            className="font-mono text-mono-xs text-light-on-surface-variant mt-0.5 truncate"
          >
            {`/${meta.domain}/${meta.platform}/${meta.designId}`}
          </p>
        </div>
        <Chip tone="neutral">{isLoadingFiles ? 'Loading…' : `${files.length} files`}</Chip>
      </div>

      <StatGrid
        stats={[
          { label: 'Author', value: meta.author },
          { label: 'Updated', value: meta.updated },
          { label: 'Total size', value: `${totalMB.toFixed(1)} MB` },
          { label: 'Design ID', value: `#${meta.designId}` },
        ]}
      />

      <div className="flex items-center justify-between pt-gutter-xs">
        <span className="font-label text-label-md text-light-on-surface-variant">
          Files in this folder
        </span>
        <span className="font-label text-label-sm text-light-on-surface-variant">
          Multi-select 3D
        </span>
      </div>

      <div
        ref={scrollRef}
        id="project-file-list"
        data-component-id="list-two-line"
        data-component-type="list"
        data-component-variant="two-line"
        className="flex-1 overflow-y-auto panel-scroll pr-0.5"
      >
        {isLoadingFiles && files.length === 0 ? (
          <div
            role="status"
            aria-live="polite"
            className="px-gutter-md py-gutter-lg rounded bg-light-surface-container-low border border-light-outline-variant flex items-center gap-gutter-sm text-light-on-surface-variant"
          >
            <Icon name="hourglass_top" className="text-[18px] text-light-primary" />
            <span className="font-body text-body-sm">Loading files…</span>
          </div>
        ) : (
          <ul className="relative w-full" style={{ height: `${rowVirtualizer.getTotalSize()}px` }}>
            {virtualItems.map((virtualRow) => {
              const file = files[virtualRow.index]
              if (!file) return null
              const isModel = file.kind === 'model'
              const active = isModel ? selectedIds.has(file.id) && !activeImageId : activeImageId === file.id

              return (
                <li
                  key={file.id}
                  data-index={virtualRow.index}
                  ref={rowVirtualizer.measureElement}
                  className="absolute left-0 top-0 w-full pb-gutter-xs"
                  style={{ transform: `translateY(${virtualRow.start}px)` }}
                >
                  <button
                    type="button"
                    {...(isModel
                      ? { role: 'checkbox' as const, 'aria-checked': selectedIds.has(file.id) }
                      : { 'aria-pressed': Boolean(active) })}
                    onClick={() => onSelectFile(file)}
                    className={cx(
                      'w-full flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded text-left',
                      'transition-colors duration-state-change border',
                      active
                        ? 'bg-light-surface-container-low border-light-primary'
                        : 'bg-light-surface-container-lowest border-transparent hover:bg-light-surface-container-low',
                    )}
                  >
                    <span className="flex items-center gap-gutter-sm min-w-0">
                      <Icon
                        name={iconFor(file)}
                        className={cx(
                          'text-[18px]',
                          active ? 'text-light-primary' : 'text-light-on-surface-variant',
                        )}
                      />
                      <span className="flex flex-col min-w-0">
                        <span
                          data-design-text-token="label-lg"
                          className="font-label text-label-lg text-light-on-surface truncate"
                        >
                          {file.name}
                        </span>
                        <span
                          data-design-text-token="mono-xs"
                          className="font-mono text-mono-xs text-light-on-surface-variant tabular-nums"
                        >
                          {detailFor(file)}
                        </span>
                      </span>
                    </span>
                    <Icon
                      name={
                        isModel
                          ? selectedIds.has(file.id)
                            ? 'check_box'
                            : 'check_box_outline_blank'
                          : active
                            ? 'visibility'
                            : 'open_in_new'
                      }
                      className={cx(
                        'text-[18px]',
                        active ? 'text-light-primary' : 'text-light-on-surface-variant',
                      )}
                    />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {hasNextPage ? (
        <div className="pt-gutter-xs">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isFetchingNextPage || !onLoadMore}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container transition-colors duration-state-change disabled:opacity-50"
          >
            <Icon
              name={isFetchingNextPage ? 'progress_activity' : 'expand_more'}
              className="text-[16px] text-light-primary"
            />
            <span data-design-text-token="label-md">
              {isFetchingNextPage ? 'Loading more…' : 'Load more files'}
            </span>
          </button>
        </div>
      ) : null}

      <div className="pt-gutter-xs border-t border-light-outline-variant">
        <label
          data-component-id="button-with-icon"
          data-component-type="button"
          data-component-variant="with-icon"
          className="cursor-pointer w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container transition-colors duration-state-change"
        >
          <Icon name="upload_file" className="text-[16px] text-light-primary" />
          <span data-design-text-token="label-md">Load info.md</span>
          <input
            type="file"
            accept=".md,.txt"
            className="hidden"
            onChange={(event) => {
              const picked = event.target.files?.[0]
              if (picked) onLoadInfoMdFile(picked)
              event.target.value = ''
            }}
          />
        </label>
      </div>
    </PanelRail>
  )
}
