import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider, createRouter, parseSearchWith, stringifySearchWith } from '@tanstack/react-router'
import './index.css'
import { routeTree } from './routeTree.gen'

/**
 * Application entry.
 *
 * The router is created once outside React and handed to `RouterProvider`; the root layout supplies
 * the `QueryClientProvider` so data defaults stay in one place (`src/pages/__root.tsx`).
 *
 * Search params are serialised as bare strings rather than with the router's JSON default. All of
 * this app's params are ids (`?project=3381811`), and the JSON default would quote any value that
 * happens to parse as JSON, producing `?project=%223381811%22` — correct, but hostile to the
 * deep links this workspace is meant to support. `validateSearch` still normalises and defaults.
 */
const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  parseSearch: parseSearchWith((value) => value),
  stringifySearch: stringifySearchWith((value) => String(value)),
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('MeshStudio root container missing from document')
}

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
