import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrandMark } from './BrandMark'

describe('BrandMark', () => {
  it('is a link back to the folder library with a meaningful name', () => {
    render(<BrandMark />)

    expect(screen.getByRole('link', { name: /MeshStudio/ })).toHaveAttribute('href', '/folders')
  })

  it('honours an alternate target', () => {
    render(<BrandMark href="/viewer" />)

    expect(screen.getByRole('link', { name: /MeshStudio/ })).toHaveAttribute('href', '/viewer')
  })

  it('renders the product glyph as decoration only', () => {
    const { container } = render(<BrandMark />)
    const glyph = container.querySelector('.material-symbols-outlined')

    expect(glyph?.textContent).toBe('deployed_code')
    expect(glyph?.getAttribute('aria-hidden')).toBe('true')
  })
})
