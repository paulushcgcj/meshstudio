/**
 * Test helpers for components that render router primitives.
 *
 * `Link` needs a router context. A memory router with a root stub keeps the components under test
 * real without booting the generated route tree, and `initialHistory` makes the entries addressable.
 */
import type { ReactElement } from 'react'
import {
  RouterContextProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  parseSearchWith,
  stringifySearchWith,
} from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'

const RootRoute = createRootRoute()
const AnyRoute = createRoute({ getParentRoute: () => RootRoute, path: '/' })

const routeTree = RootRoute.addChildren([AnyRoute])

/** Builds a throwaway router positioned at `path`. */
export function createTestRouter(path = '/') {
  return createRouter({
    routeTree,
    // Mirrors the production router's string search-param serialisation.
    parseSearch: parseSearchWith((value) => value),
    stringifySearch: stringifySearchWith((value) => String(value)),
    // Cast: the stub tree is structurally simpler than the generated one, which is all links need.
    history: createMemoryHistory({ initialEntries: [path] }) as never,
  })
}

/**
 * Renders `ui` with router context only.
 *
 * `RouterProvider` mounts the matched route and ignores children, so components that merely call
 * `Link`/`useRouter` are wrapped in the context provider directly.
 */
export function renderWithRouter(ui: ReactNode, path = '/'): ReturnType<typeof render> {
  const router = createTestRouter(path)
  // Cast: the stub route tree is structurally narrower than the provider's registered-router type.
  return render(
    <RouterContextProvider router={router as never}>{ui as ReactElement}</RouterContextProvider> as ReactElement,
  )
}

/** Fresh cache per call so query tests never share state. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  })
}

/** Renders `ui` inside a query provider with an isolated cache. */
export function renderWithQuery(ui: ReactNode, client = createTestQueryClient()): ReturnType<typeof render> {
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

export { QueryClient, QueryClientProvider }
