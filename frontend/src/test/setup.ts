/**
 * Vitest setup: jsdom shims and matchers.
 *
 * Loaded by every unit test via `test.setupFiles` in `vite.config.ts`.
 */
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// A developer's frontend/.env (VITE_API_BASE_URL=/) must not decide which repository implementation
// the suites see: Vitest loads .env files into import.meta.env, and the repository singleton picks
// its implementation at module-evaluation time. Wipe it here; suites that WANT the HTTP seam stub
// it back explicitly and reload the module registry (see the integration tests).
// Mutating the live object (not process.env) so it holds even when the repository module is
// statically imported and evaluated before any test hook runs.
delete (import.meta.env as Record<string, unknown>).VITE_API_BASE_URL

// React 19 + StrictMode: RTL auto-cleanup is not guaranteed across projects config, so clear the DOM.
afterEach(() => {
  cleanup()
})

/**
 * `@react-three/fiber` needs a WebGL context that jsdom does not provide. Viewport components are
 * covered by rendering the screens with the canvas stubbed; anything touching this returns null so
 * three.js never tries to build a real renderer under jsdom.
 */
if (!globalThis.HTMLCanvasElement.prototype.getContext) {
  globalThis.HTMLCanvasElement.prototype.getContext = () => null
}
