/**
 * Vitest setup: jsdom shims and matchers.
 *
 * Loaded by every unit test via `test.setupFiles` in `vite.config.ts`.
 */
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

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
