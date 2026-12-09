import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CanvasErrorBoundary } from './CanvasErrorBoundary'

/** A component that fails the way a WebGL-less `@react-three/fiber` Canvas does. */
function Boom(): never {
  throw new Error('THREE.WebGLRenderer: Error creating WebGL context.')
}

describe('CanvasErrorBoundary', () => {
  it('renders children when nothing throws', () => {
    render(
      <CanvasErrorBoundary label="3D model canvas">
        <p>scene</p>
      </CanvasErrorBoundary>,
    )

    expect(screen.getByText('scene')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps the failure contained and tells the user what still works', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <CanvasErrorBoundary label="3D model canvas">
        <Boom />
      </CanvasErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('3D view unavailable')).toBeInTheDocument()
    expect(screen.getByText(/side panels are still usable/)).toBeInTheDocument()
  })

  it('logs the underlying cause for diagnosis', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <CanvasErrorBoundary label="Assembly build plate canvas">
        <Boom />
      </CanvasErrorBoundary>,
    )

    expect(spy).toHaveBeenCalled()
    // React prepends its own format string, so search every argument.
    const logged = spy.mock.calls.flat().map(String).join(' ')
    expect(logged).toContain('Assembly build plate canvas')
    expect(logged).toContain('Error creating WebGL context')
  })

  it('re-attempts the scene on retry', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    // Mutable flag rather than per-render counter: React 19 may render a component more than once.
    let webglAvailable = false

    function Scene() {
      if (!webglAvailable) throw new Error('no webgl')
      return <p>recovered scene</p>
    }

    const user = userEvent.setup()
    render(
      <CanvasErrorBoundary label="3D model canvas">
        <Scene />
      </CanvasErrorBoundary>,
    )

    expect(screen.getByText('3D view unavailable')).toBeInTheDocument()

    webglAvailable = true
    await user.click(screen.getByRole('button', { name: /Retry/ }))

    expect(screen.getByText('recovered scene')).toBeInTheDocument()
    spy.mockRestore()
  })
})
