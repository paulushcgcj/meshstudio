import type { ReactNode } from 'react'
import { Link, Outlet, createRootRoute, useRouterState } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '../lib/queryClient'

/**
 * Application shell shared by every screen.
 *
 * Source: each Stitch `code.html` sets the same document treatment on `<body>` —
 * `bg-light-surface text-light-on-surface font-body antialiased` plus a secondary-container selection
 * colour (`stitch/stl_visualizer_workspace/code.html:164`) — and mounts into a
 * `min-h-[1024px] w-full` root (`:165`). Those classes live on `<body>`/`#root` in `index.html` for
 * this SPA; what remains here is the provider stack and the not-found branch.
 *
 * This is declarative (SPA) mode, so the root route renders an `<Outlet />` rather than a full
 * document — `index.html` owns `<html>` and `<body>`.
 */
export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: RootNotFound,
})

function RootLayout(): ReactNode {
  const locationKey = useRouterState({ select: (s) => s.location.href })

  return (
    <QueryClientProvider client={queryClient}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-gutter-lg focus:left-gutter-lg focus:z-50 focus:px-gutter-md focus:py-gutter-sm focus:rounded focus:bg-light-primary focus:text-light-on-primary focus:font-label focus:text-label-md"
      >
        Skip to content
      </a>
      <div key={locationKey} className="route-fade">
        <Outlet />
      </div>
    </QueryClientProvider>
  )
}

/** Route-level fallback for an unmatched path. */
function RootNotFound(): ReactNode {
  return (
    <main className="min-h-screen w-full bg-light-surface stitch-dot-grid flex items-center justify-center p-gutter-xl">
      <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl max-w-md text-center flex flex-col gap-gutter-md">
        <h1 className="font-headline text-headline-md text-light-on-surface">Page not found</h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          That address is not part of the MeshStudio workspace.
        </p>
        <Link
          to="/folders"
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change"
        >
          Back to project folders
        </Link>
      </div>
    </main>
  )
}
