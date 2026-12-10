/**
 * Integration evidence for the HTTP data path.
 *
 * The unit tests in `repository.unit.test.ts` exercise the client against a stubbed fetch and assert
 * returned objects. They cannot answer the question that actually blocked this work: does the data
 * survive React Query and reach a rendered screen? A real browser session showed the screens stuck on
 * their loading fallback while direct `repository.getFolder()` calls returned service data, so the
 * gap was somewhere in query -> component, not in fetch.
 *
 * The payloads here are verbatim responses captured from the running Go service against the real
 * library, not hand-written fixtures, so shape drift between server and client fails this test.
 */
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { FoldersDirectory } from './FoldersDirectory'
import { RouterContextProvider } from '@tanstack/react-router'
import { createTestRouter } from '../../../test/harness'

/** Verbatim `GET /api/v1/folders` from the Go service. */
const LIVE_FOLDERS = {
  id: '/',
  name: 'STL',
  path: [],
  categories: [
    {
      id: '/Animes',
      name: 'Animes',
      path: '/Animes',
      subcategoryCount: 8,
      projectCount: 2,
      children: { categories: [], projects: [] },
    },
    {
      id: '/Household',
      name: 'Household',
      path: '/Household',
      subcategoryCount: 0,
      projectCount: 8,
      children: { categories: [], projects: [] },
    },
  ],
  projects: [
    {
      designId: 'Decoration',
      title: 'Decoration',
      path: '/Decoration',
      platform: 'local-cad',
      status: 'inbox',
      author: '',
      updated: '2026-11-24',
      fileCount: 623,
      stlCount: 102,
      sizeMB: 2261,
      sizeBytes: 2260996958,
      tags: [],
      hasInfoMd: false,
      featured: false,
    },
  ],
}

/** Verbatim `GET /api/v1/folders?path=/Animes`. */
const LIVE_ANIMES = {
  id: '/Animes',
  name: 'Animes',
  path: ['Animes'],
  categories: [
    {
      id: '/Animes/Dragon Ball',
      name: 'Dragon Ball',
      path: '/Animes/Dragon Ball',
      subcategoryCount: 8,
      projectCount: 0,
      children: { categories: [], projects: [] },
    },
  ],
  projects: [],
}

/** Verbatim `GET /api/v1/search?q=kamehameha` shape from the Go service. */
const LIVE_SEARCH = {
  items: [
    {
      kind: 'project',
      name: 'Goku kamehameha',
      path: '/Animes/Dragon Ball/Goku kamehameha',
      project: {
        designId: 'Goku kamehameha',
        title: 'Goku kamehameha',
        path: '/Animes/Dragon Ball/Goku kamehameha',
        platform: 'local-cad',
        status: 'inbox',
        author: '',
        updated: '2026-11-24',
        fileCount: 1,
        stlCount: 1,
        sizeMB: 0.2,
        sizeBytes: 200000,
        tags: [],
        hasInfoMd: false,
        featured: false,
      },
    },
  ],
  truncated: false,
}

function installFetch() {
  const seen: string[] = []
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    seen.push(url)
    const body = url.includes('/api/v1/search')
      ? LIVE_SEARCH
      : url.includes('path=%2FAnimes')
        ? LIVE_ANIMES
        : LIVE_FOLDERS
    return {
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => body,
      text: async () => JSON.stringify(body),
    }
  }) as unknown as typeof globalThis.fetch
  return seen
}

function renderScreen(Screen: typeof FoldersDirectory) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
  return render(
    <QueryClientProvider client={client}>
      <RouterContextProvider router={createTestRouter('/') as never}>
        <Screen rootName="STL" />
      </RouterContextProvider>
    </QueryClientProvider>,
  )
}

/**
 * Loads the repository module AFTER the env is stubbed.
 *
 * `repository` is a module-level const chosen from `import.meta.env` at evaluation time, so a static
 * import anywhere in this file's graph would resolve it to the fixture implementation before
 * `beforeEach` ran. Resetting the registry and importing dynamically is what makes the stub effective.
 */
async function loadFreshRepository() {
  vi.resetModules()
  const mod = await import('../../../data/repository')
  return mod.repository
}

describe('FoldersDirectory over the http repository', () => {
  beforeEach(() => {
    // This is the switch the app relies on: "/" selects same-origin /api/v1 through the proxy.
    vi.stubEnv('VITE_API_BASE_URL', '/')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    vi.resetModules()
  })

  it('selects the http implementation when the base url is configured', async () => {
    installFetch()
    const repository = await loadFreshRepository()

    expect(repository).toBeDefined()
    // Proof it is the HTTP implementation: an asset URL is built from the configured base.
    expect(repository.assetUrl('/a b', 'x.stl')).toContain('/api/v1/project/asset?')
  })

  it('renders live categories through React Query', async () => {
    installFetch()
    await loadFreshRepository()

    // Re-import the screen so its query imports resolve against the freshly-loaded repository.
    const { FoldersDirectory: Screen } = await import('./FoldersDirectory')
    renderScreen(Screen)

    // Category cards render as buttons (project cards render titles as h3 headings).
    // Asserting by role proves the live-shaped category data reached the DOM through React Query.
    expect(await screen.findByRole('button', { name: /Animes/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Household/ })).toBeInTheDocument()
  })

  it('issues a same-origin request for the canonical root path', async () => {
    const seen = installFetch()
    await loadFreshRepository()

    const { FoldersDirectory: Screen } = await import('./FoldersDirectory')
    renderScreen(Screen)

    await waitFor(() => expect(seen.length).toBeGreaterThan(0), { timeout: 3000 })
    expect(seen[0]).toBe('http://localhost:3000/api/v1/folders')
  })

  it('renders a project card from live data, including the size and info.md rules', async () => {
    installFetch()
    await loadFreshRepository()

    const { FoldersDirectory: Screen } = await import('./FoldersDirectory')
    renderScreen(Screen)

    const title = await screen.findByRole('heading', { name: 'Decoration' })
    const card = title.closest('article')

    expect(card).not.toBeNull()
    // 2261 MB arrives as sizeMB from the service; the card formats it through toDisplayMB.
    expect(card?.textContent).toContain('2261.0 MB')
    // hasInfoMd: false must suppress the info.md action but keep the viewer link.
    expect(card?.querySelector('a[href*="/info"]')).toBeNull()
    expect(card?.querySelector('a[href*="/viewer"]')).not.toBeNull()
  })
})

describe('FoldersDirectory library-wide search', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_BASE_URL', '/')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    vi.resetModules()
  })

  it('renders cross-folder matches from the search endpoint', async () => {
    const seen = installFetch()
    await loadFreshRepository()

    const { FoldersDirectory: Screen } = await import('./FoldersDirectory')
    renderScreen(Screen)

    const input = await screen.findByRole('searchbox', { name: /Filter folders/ })
    fireEvent.change(input, { target: { value: 'kamehameha' } })

    const heading = await screen.findByRole('heading', { name: 'Matches across the library' })
    expect(heading).toBeInTheDocument()
    // The hit links straight into the viewer with its real library path.
    const link = await screen.findByRole('link', { name: /Open 3D/ })
    expect(link.getAttribute('href')).toContain('project=')
    expect(link.getAttribute('href')).toContain('Goku')
    expect(seen.some((url) => url.includes('/api/v1/search?q=kamehameha'))).toBe(true)
  })
})
