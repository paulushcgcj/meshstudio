import type { FC } from 'react'
import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { BrandMark } from '../../../components/ui/BrandMark'
import { Icon } from '../../../components/ui/Icon'
import { PanelRail } from '../../../components/ui/PanelRail'
import { PillToggleGroup } from '../../../components/ui/PillToggleGroup'
import { StatGrid } from '../../../components/ui/StatGrid'
import { cx } from '../../../lib/cx'
import { useFolder, useLibrarySearch } from '../../../data/queries'
import type { CategoryNode, FolderNode, LibrarySearchResult, ProjectSummary } from '../../../data/types'

/**
 * Project Folders Directory.
 *
 * Source: `stitch/project_folders_directory/code.html` — `TopBar` (328-396), `FilterSidebar`
 * (398-449), `CategoryCard` (452-492), `ProjectCard` (495-560) and the filter pipeline in `App`
 * (562-646). The trail-stack navigation model, the two independent filters, the search term and the
 * grid/list switch all behave as the source describes them.
 *
 * The source's category/project cards link to relative `.html` files that do not exist in this repo,
 * so card actions become typed `Link`s carrying the real `designId` (plan decision D-011).
 */
export interface FoldersDirectoryProps {
  /** Name shown for the workspace root crumb, taken from the root listing. */
  readonly rootName: string
}

type TypeFilter = 'all' | 'category' | 'project'
type PlatformFilter = 'all' | 'makerworld' | 'printables' | 'local-cad'
type ViewMode = 'grid' | 'list'

const TYPE_OPTIONS: readonly { id: TypeFilter; label: string }[] = [
  { id: 'all', label: 'All subfolders' },
  { id: 'category', label: 'Categories only' },
  { id: 'project', label: 'Projects only' },
]

const PLATFORM_OPTIONS: readonly PlatformFilter[] = ['all', 'makerworld', 'printables', 'local-cad']

/** Platform badge colour is informational only; the source uses one neutral chip. */
const FilterRadio: FC<{
  options: readonly { id: string; label: string }[]
  value: string
  name: string
  onSelect: (id: string) => void
}> = ({ options, value, name, onSelect }) => (
  <div role="radiogroup" aria-label={name} className="flex flex-col gap-gutter-xs">
    {options.map((option) => {
      const checked = option.id === value
      return (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={checked}
          onClick={() => onSelect(option.id)}
          className={cx(
            'w-full flex items-center justify-between px-gutter-md py-gutter-xs rounded font-label text-label-md',
            'transition-colors duration-state-change border',
            checked
              ? 'bg-light-surface-container-low text-light-primary border-light-primary'
              : 'text-light-on-surface hover:bg-light-surface-container-low border-transparent',
          )}
        >
          <span className="capitalize">{option.label}</span>
          {checked ? <Icon name="check" className="text-[16px] text-light-primary" /> : null}
        </button>
      )
    })}
  </div>
)

/** Category subfolder card, with the source's separate grid and list treatments. */
const CategoryCard: FC<{ category: CategoryNode; viewMode: ViewMode; onOpen: () => void }> = ({
  category,
  viewMode,
  onOpen,
}) => {
  const subText = `${category.subcategoryCount} ${
    category.subcategoryCount === 1 ? 'subcategory' : 'subcategories'
  } · ${category.projectCount} ${category.projectCount === 1 ? 'project' : 'projects'}`
  const iconSize = viewMode === 'list' ? 'text-[20px]' : 'text-[22px]'
  const tileSize = viewMode === 'list' ? 'w-9 h-9' : 'w-10 h-10'

  return (
    <button
      type="button"
      onClick={onOpen}
      data-component-id="card-interactive-2"
      data-component-type="card"
      data-component-variant="interactive"
      className={cx(
        'text-left rounded-lg bg-light-surface-container-low border border-light-outline-variant',
        'hover:border-light-primary hover:bg-light-surface-container-lowest transition-colors duration-state-change',
        'flex items-center justify-between gap-gutter-md',
        viewMode === 'list' ? 'w-full px-gutter-lg py-gutter-md' : 'p-panel-pad shadow-[0_2px_8px_rgba(25,28,35,0.04)]',
      )}
    >
      <span className="flex items-center gap-gutter-md min-w-0">
        <span
          className={cx(
            'inline-flex items-center justify-center rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-secondary shrink-0',
            tileSize,
          )}
        >
          <Icon name="folder" className={iconSize} />
        </span>
        <span className="flex flex-col min-w-0">
          <span className="font-headline text-title-md text-light-on-surface truncate">
            {category.name}
          </span>
          <span
            className={cx(
              'font-mono text-mono-xs text-light-on-surface-variant tabular-nums',
              viewMode === 'grid' && 'mt-0.5',
            )}
          >
            {subText}
          </span>
        </span>
      </span>
      <Icon name="chevron_right" className="text-[20px] text-light-on-surface-variant shrink-0" />
    </button>
  )
}

/** Project folder card carrying the metadata a downstream screen needs. */
const ProjectCard: FC<{ folder: ProjectSummary; viewMode: ViewMode }> = ({ folder, viewMode }) => {
  const actions = (
    <>
      <Link
        to="/viewer"
        search={{ project: folder.path }}
        className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change"
      >
        <Icon name="view_in_ar" className="text-[16px]" />
        Open 3D
      </Link>
      {folder.hasInfoMd ? (
        <Link
          to="/info"
          search={{ project: folder.path }}
          aria-label={`View info.md for ${folder.title}`}
          title="View info.md"
          className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change"
        >
          <Icon name="info" className="text-[16px]" />
        </Link>
      ) : null}
    </>
  )

  if (viewMode === 'list') {
    return (
      <article
        data-component-id="card-action"
        data-component-type="card"
        data-component-variant="action"
        className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-[0_4px_16px_-2px_rgba(25,28,35,0.06)] flex items-center justify-between gap-gutter-lg"
      >
        <div className="flex items-center gap-gutter-md min-w-0">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface-container-low text-light-primary shrink-0">
            <Icon name="deployed_code" className="text-[22px]" />
          </span>
          <div className="min-w-0">
            <h3 className="font-headline text-title-md text-light-on-surface truncate">{folder.title}</h3>
            <p className="font-mono text-mono-xs text-light-on-surface-variant truncate">
              {`${folder.path} · ${folder.author} · ${folder.fileCount} files (${folder.sizeMB.toFixed(1)} MB)`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-sm shrink-0">{actions}</div>
      </article>
    )
  }

  return (
    <article
      data-component-id="card-action"
      data-component-type="card"
      data-component-variant="action"
      className={cx(
        'rounded-lg bg-light-surface-container-lowest border p-panel-pad flex flex-col justify-between gap-gutter-md',
        'shadow-[0_8px_24px_-4px_rgba(25,28,35,0.08)] transition-colors duration-state-change hover:border-light-primary',
        folder.featured ? 'border-light-primary' : 'border-light-outline-variant',
      )}
    >
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex items-start justify-between gap-gutter-sm">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-light-surface-container-low text-light-primary">
            <Icon name="deployed_code" className="text-[22px]" />
          </span>
          <span className="font-mono text-mono-xs px-gutter-sm py-0.5 rounded-full bg-light-surface-container-low text-light-on-surface-variant">
            {folder.platform}
          </span>
        </div>
        <div>
          <h3 className="font-headline text-title-md text-light-on-surface text-balance">{folder.title}</h3>
          <p className="font-mono text-mono-xs text-light-on-surface-variant mt-0.5 truncate">
            {folder.author}
          </p>
        </div>
        <StatGrid
          columns={3}
          stats={[
            { label: 'Models', value: `${folder.stlCount} 3D` },
            { label: 'Size', value: `${folder.sizeMB.toFixed(1)} MB` },
            { label: 'Updated', value: folder.updated.slice(5) },
          ]}
        />
        <div className="flex flex-wrap gap-1">
          {folder.tags.map((tag) => (
            <span
              key={tag}
              className="font-mono text-mono-xs px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
      <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center gap-gutter-xs">
        <Link
          to="/viewer"
          search={{ project: folder.path }}
          className="flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change"
        >
          <Icon name="view_in_ar" className="text-[16px]" />
          Open folder
        </Link>
        <Link
          to="/assembly"
          search={{ project: folder.path }}
          title="Assembly Studio"
          aria-label={`Open ${folder.title} in Assembly Studio`}
          className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change"
        >
          <Icon name="view_quilt" className="text-[16px]" />
        </Link>
        {folder.hasInfoMd ? (
          <Link
            to="/info"
            search={{ project: folder.path }}
            title="View info.md"
            aria-label={`View info.md for ${folder.title}`}
            className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change"
          >
            <Icon name="info" className="text-[16px]" />
          </Link>
        ) : null}
      </footer>
    </article>
  )
}

/**
 * Searchable, filterable browser over the model library folder tree.
 *
 * Navigation fetches each folder rather than reading `children` off a node it already holds. The
 * mockups browsed one in-memory `FOLDER_TREE`, but the model service lists a single directory per
 * request and returns empty `children` in the summaries it hands out, so browsing from the cached
 * object would open an empty folder. Declared counts on a listing match the children that folder
 * actually returns, which is what keeps the badges honest under lazy fetching.
 */
export const FoldersDirectory: FC<FoldersDirectoryProps> = ({ rootName }) => {
  const [trail, setTrail] = useState<readonly CategoryNode[]>([])
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [platform, setPlatform] = useState<PlatformFilter>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')

  // The deepest trail entry names the folder currently listed; empty path is the workspace root.
  const currentPath = trail.length > 0 ? trail[trail.length - 1].path : ''
  const folder = useFolder(currentPath)

  // Memoised so the filter memos below keep a stable dependency. Rebuilding this literal on every
  // render while a folder is in flight would silently void their memoisation.
  const node: FolderNode = useMemo(
    () =>
      folder.data ?? {
        id: currentPath,
        name: rootName,
        path: [],
        categories: [],
        projects: [],
      },
    [folder.data, currentPath, rootName],
  )
  const currentName = trail.length > 0 ? trail[trail.length - 1].name : rootName

  const term = query.trim().toLowerCase()

  // The box filters the CURRENT level instantly (source behaviour); the deferred copy drives the
  // library-wide search so typing does not stampede the service.
  const deferredTerm = useDeferredValue(term)
  const librarySearch = useLibrarySearch(deferredTerm)
  const showLibraryMatches = deferredTerm.length >= 2

  const visibleCategories = useMemo(() => {
    if (typeFilter === 'project') return []
    return node.categories.filter((category) => !term || category.name.toLowerCase().includes(term))
  }, [node, typeFilter, term])

  const visibleProjects = useMemo(() => {
    if (typeFilter === 'category') return []
    return node.projects.filter((project) => {
      if (platform !== 'all' && project.platform !== platform) return false
      if (!term) return true
      return (
        project.title.toLowerCase().includes(term) ||
        project.author.toLowerCase().includes(term) ||
        project.tags.some((tag) => tag.toLowerCase().includes(term))
      )
    })
  }, [node, typeFilter, platform, term])

  const openCategory = (category: CategoryNode): void => {
    setTrail((prev) => [...prev, category])
    setQuery('')
  }

  /** Jump straight to a deep category from search: rebuild the trail from its path segments. */
  const openTrail = (address: string): void => {
    const segments = address.split('/').filter(Boolean)
    const nodes: CategoryNode[] = segments.map((name, index) => ({
      id: `/${segments.slice(0, index + 1).join('/')}`,
      name,
      path: `/${segments.slice(0, index + 1).join('/')}`,
      subcategoryCount: 0,
      projectCount: 0,
      children: { categories: [], projects: [] },
    }))
    setTrail(nodes)
    setQuery('')
  }

  const libraryMatches = useMemo(() => librarySearch.data?.items ?? [], [librarySearch.data])

  const navigateTrail = (index: number): void => {
    setTrail(index === -1 ? [] : (prev) => prev.slice(0, index + 1))
  }

  return (
    <div className="relative min-h-screen w-full bg-light-surface stitch-dot-grid">
      <header className="fixed top-viewport-inset left-viewport-inset right-viewport-inset z-30 flex items-center justify-between gap-gutter-md pointer-events-none">
        <div className="flex items-center gap-gutter-sm pointer-events-auto min-w-0">
          <BrandMark />
          <nav
            aria-label="Breadcrumb"
            data-component-id="breadcrumb-with-icon"
            data-component-type="breadcrumb"
            data-component-variant="with-icon"
            className="inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(25,28,35,0.08)]"
          >
            <ol className="flex items-center gap-gutter-xs">
              <li className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => navigateTrail(-1)}
                  aria-current={trail.length === 0 ? 'page' : undefined}
                  className={cx(
                    'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full transition-colors duration-state-change',
                    trail.length === 0
                      ? 'bg-light-surface-container-low text-light-on-surface'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low',
                  )}
                >
                  <Icon
                    name="folder_open"
                    className={cx('text-[15px]', trail.length === 0 && 'text-light-primary')}
                  />
                  <span className="font-label text-label-md">{rootName}</span>
                </button>
              </li>
              {trail.map((category, index) => (
                <li key={category.path} className="flex items-center gap-gutter-xs">
                  <Icon name="chevron_right" className="text-[16px] text-light-on-surface-variant" />
                  <button
                    type="button"
                    onClick={() => navigateTrail(index)}
                    aria-current={index === trail.length - 1 ? 'page' : undefined}
                    className={cx(
                      'inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full transition-colors duration-state-change',
                      index === trail.length - 1
                        ? 'bg-light-surface-container-low text-light-on-surface'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container-low',
                    )}
                  >
                    <span className="font-label text-label-md">{category.name}</span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>

        <div className="pointer-events-auto flex items-center gap-gutter-sm">
          <label className="inline-flex items-center gap-gutter-sm px-gutter-md py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-[0_4px_16px_-2px_rgba(25,28,35,0.08)]">
            <Icon name="search" className="text-[17px] text-light-on-surface-variant" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter categories or projects..."
              aria-label="Filter folders"
              className="w-56 border-0 bg-transparent p-0 font-body text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:ring-0"
            />
          </label>
          <PillToggleGroup
            ariaLabel="Layout"
            value={viewMode}
            onChange={(value) => setViewMode(value as ViewMode)}
            options={[
              { value: 'grid', label: 'Grid', icon: 'grid_view', ariaLabel: 'Grid view' },
              { value: 'list', label: 'List', icon: 'view_list', ariaLabel: 'List view' },
            ]}
          />
        </div>
      </header>

      <PanelRail ariaLabel="Folder filters">
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="min-w-0">
            <h1 className="font-headline text-title-md text-light-on-surface truncate">{currentName}</h1>
            <p className="font-mono text-mono-xs text-light-on-surface-variant mt-0.5">Current folder</p>
          </div>
          <ChipCount value={node.categories.length + node.projects.length} />
        </div>

        <StatGrid
          stats={[
            { label: 'Categories', value: `${node.categories.length} folders` },
            { label: 'Projects', value: `${node.projects.length} models` },
          ]}
        />

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant">Folder type</span>
          <FilterRadio
            name="Folder type"
            value={typeFilter}
            onSelect={(id) => setTypeFilter(id as TypeFilter)}
            options={TYPE_OPTIONS.map((option) => ({ id: option.id, label: option.label }))}
          />
        </div>

        <div className="flex flex-col gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant">
          <span className="font-label text-label-sm text-light-on-surface-variant">Project platform</span>
          <FilterRadio
            name="Project platform"
            value={platform}
            onSelect={(id) => setPlatform(id as PlatformFilter)}
            options={PLATFORM_OPTIONS.map((id) => ({
              id,
              label: id === 'all' ? 'All platforms' : id,
            }))}
          />
        </div>
      </PanelRail>

      <main className="pt-20 pb-16 pl-80 pr-viewport-inset">
        <div className="max-w-5xl mx-auto flex flex-col gap-gutter-xl">
          {showLibraryMatches ? (
            <section aria-labelledby="library-matches-heading" className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 id="library-matches-heading" className="font-headline text-title-md text-light-on-surface">
                  Matches across the library
                </h2>
                <span className="font-mono text-mono-xs text-light-on-surface-variant tabular-nums">
                  {librarySearch.isPending && !librarySearch.data
                    ? 'searching…'
                    : `${libraryMatches.length} result${libraryMatches.length === 1 ? '' : 's'}`}
                </span>
              </div>
              {librarySearch.status === 'error' ? (
                <p role="alert" className="font-body text-body-md text-light-on-surface-variant">
                  Search is unavailable right now — the level filter below still works.
                </p>
              ) : libraryMatches.length === 0 && !librarySearch.isPending ? (
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Nothing named “{deferredTerm}” in any folder.
                </p>
              ) : (
                <ul className="flex flex-col gap-gutter-sm" role="list">
                  {libraryMatches.map((match) => (
                    <SearchResultRow
                      key={`${match.kind}:${match.path}`}
                      match={match}
                      onOpenCategory={() => openTrail(match.path)}
                    />
                  ))}
                </ul>
              )}
              {librarySearch.data?.truncated ? (
                <p className="font-mono text-mono-xs text-light-on-surface-variant">
                  The search walked as far as its budget allows — refine the term for deeper hits.
                </p>
              ) : null}
            </section>
          ) : null}

          {visibleCategories.length > 0 ? (
            <section aria-labelledby="categories-heading" className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 id="categories-heading" className="font-headline text-title-md text-light-on-surface">
                  Categories
                </h2>
                <span className="font-mono text-mono-xs text-light-on-surface-variant tabular-nums">
                  {`${visibleCategories.length} folders`}
                </span>
              </div>
              <div
                id="categories-grid"
                className={viewMode === 'grid' ? 'grid grid-cols-3 gap-gutter-md' : 'flex flex-col gap-gutter-sm'}
              >
                {visibleCategories.map((category) => (
                  <CategoryCard
                    key={category.path}
                    category={category}
                    viewMode={viewMode}
                    onOpen={() => openCategory(category)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {visibleProjects.length > 0 ? (
            <section aria-labelledby="projects-heading" className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 id="projects-heading" className="font-headline text-title-md text-light-on-surface">
                  Projects
                </h2>
                <span className="font-mono text-mono-xs text-light-on-surface-variant tabular-nums">
                  {`${visibleProjects.length} models`}
                </span>
              </div>
              <div
                id="folders-grid"
                className={viewMode === 'grid' ? 'grid grid-cols-3 gap-gutter-lg items-stretch' : 'flex flex-col gap-gutter-md'}
              >
                {visibleProjects.map((folder) => (
                  <ProjectCard key={`${folder.designId}-${folder.path}`} folder={folder} viewMode={viewMode} />
                ))}
              </div>
            </section>
          ) : null}

          {folder.isPending && !folder.data ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl flex items-center justify-center gap-gutter-sm text-light-on-surface-variant"
            >
              <Icon name="hourglass_top" className="text-[18px] text-light-primary" />
              <span className="font-body text-body-md">Loading folders…</span>
            </div>
          ) : visibleCategories.length === 0 && visibleProjects.length === 0 && libraryMatches.length === 0 ? (
            <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No category or project folders match the current filter.
              </p>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  )
}

/** One library-wide search hit: projects link to the viewer, categories jump the trail. */
const SearchResultRow: FC<{ match: LibrarySearchResult; onOpenCategory: () => void }> = ({
  match,
  onOpenCategory,
}) => {
  const crumb = match.path.split('/').filter(Boolean)
  const inner = (
    <span className="flex items-center gap-gutter-md min-w-0">
      <span
        className={cx(
          'inline-flex items-center justify-center w-10 h-10 rounded-md shrink-0 border',
          match.kind === 'project'
            ? 'bg-light-primary-container/10 border-light-primary/20 text-light-primary'
            : 'bg-light-surface-container-low border-light-outline-variant text-light-secondary',
        )}
      >
        <Icon name={match.kind === 'project' ? 'view_in_ar' : 'folder'} className="text-[18px]" />
      </span>
      <span className="flex flex-col min-w-0">
        <span className="font-headline text-title-sm text-light-on-surface truncate">
          {crumb.length > 0 ? crumb[crumb.length - 1] : match.name}
        </span>
        <span className="font-mono text-mono-xs text-light-on-surface-variant truncate">{match.path}</span>
      </span>
    </span>
  )

  if (match.kind === 'category') {
    return (
      <li>
        <button
          type="button"
          onClick={onOpenCategory}
          className="w-full flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-left hover:bg-light-surface-container transition-colors duration-state-change"
        >
          {inner}
          <Icon name="chevron_right" className="text-[20px] text-light-on-surface-variant shrink-0" />
        </button>
      </li>
    )
  }

  return (
    <li className="flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant">
      <Link
        to="/viewer"
        search={{ project: match.path }}
        className="flex items-center gap-gutter-md min-w-0 hover:opacity-80 transition-opacity duration-state-change"
      >
        {inner}
      </Link>
      <span className="flex items-center gap-gutter-sm shrink-0">
        <button
          type="button"
          onClick={onOpenCategory}
          aria-label={`Open ${match.path} in the folder browser`}
          title="Open in folder browser"
          className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change"
        >
          <Icon name="folder_open" className="text-[16px]" />
        </button>
        <Link
          to="/viewer"
          search={{ project: match.path }}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change"
        >
          <Icon name="view_in_ar" className="text-[16px]" />
          Open 3D
        </Link>
      </span>
    </li>
  )
}

/** Item-count pill, matching the source's `N items` chip. */
const ChipCount: FC<{ value: number }> = ({ value }) => (
  <span className="font-mono text-mono-xs px-gutter-sm py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container tabular-nums shrink-0">
    {`${value} items`}
  </span>
)
