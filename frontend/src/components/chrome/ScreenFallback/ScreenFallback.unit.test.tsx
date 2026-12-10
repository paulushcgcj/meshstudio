import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RouterContextProvider } from '@tanstack/react-router'
import { createTestRouter } from '../../../test/harness'
import { ScreenFallback } from './ScreenFallback'

function renderFallback(ui: ReactElement) {
  const router = createTestRouter('/')
  return render(<RouterContextProvider router={router as never}>{ui}</RouterContextProvider>)
}

describe('ScreenFallback', () => {
  it('announces loading politely so it does not interrupt the reader', () => {
    renderFallback(<ScreenFallback state="pending" />)

    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByText(/Loading workspace/)).toBeInTheDocument()
  })

  it('announces errors assertively', () => {
    renderFallback(<ScreenFallback state="error" message="No project folder named 9." />)

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('No project folder named 9.')).toBeInTheDocument()
  })

  it('falls back to a generic message when the failure has no detail', () => {
    renderFallback(<ScreenFallback state="error" />)

    expect(screen.getByText(/model library did not answer/)).toBeInTheDocument()
  })

  it('only offers the escape link when the caller supplies one', () => {
    const router = createTestRouter('/')
    const { rerender } = render(
      <RouterContextProvider router={router as never}>
        <ScreenFallback state="error" />
      </RouterContextProvider>,
    )
    expect(screen.queryByRole('link')).toBeNull()

    rerender(
      <RouterContextProvider router={router as never}>
        <ScreenFallback state="error" backHref="/folders" />
      </RouterContextProvider>,
    )
    expect(screen.getByRole('link', { name: /Back to project folders/ })).toHaveAttribute(
      'href',
      '/folders',
    )
  })
})
