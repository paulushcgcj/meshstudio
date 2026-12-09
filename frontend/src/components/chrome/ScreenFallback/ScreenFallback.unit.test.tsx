import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ScreenFallback } from './ScreenFallback'

describe('ScreenFallback', () => {
  it('announces loading politely so it does not interrupt the reader', () => {
    render(<ScreenFallback state="pending" />)

    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByText(/Loading workspace/)).toBeInTheDocument()
  })

  it('announces errors assertively', () => {
    render(<ScreenFallback state="error" message="No project folder named 9." />)

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByText('No project folder named 9.')).toBeInTheDocument()
  })

  it('falls back to a generic message when the failure has no detail', () => {
    render(<ScreenFallback state="error" />)

    expect(screen.getByText(/model library did not answer/)).toBeInTheDocument()
  })

  it('only offers the escape link when the caller supplies one', () => {
    const { rerender } = render(<ScreenFallback state="error" />)
    expect(screen.queryByRole('link')).toBeNull()

    rerender(<ScreenFallback state="error" backHref="/folders" />)
    expect(screen.getByRole('link', { name: /Back to project folders/ })).toHaveAttribute(
      'href',
      '/folders',
    )
  })
})
