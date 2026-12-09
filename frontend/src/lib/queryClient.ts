/**
 * Shared TanStack Query client.
 *
 * Configured per the PWA data-fetching contract: 5 minute freshness, two retries. The fixture
 * repository resolves in ~120 ms, so retries would only mask a real backend fault; `retry` is
 * therefore limited to 2 and `refetchOnWindowFocus` is off because this is a canvas tool where a
 * silent refetch mid-drag would be disruptive.
 *
 * @module lib/queryClient
 */
import { QueryClient } from '@tanstack/react-query'

/** Client instance supplied once by the root layout. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
})
