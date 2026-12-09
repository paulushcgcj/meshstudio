import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Chip } from './Chip'

describe('Chip', () => {
  it('renders the count text verbatim', () => {
    render(<Chip>5 STLs</Chip>)

    expect(screen.getByText('5 STLs')).toBeInTheDocument()
  })

  it('uses the secondary token pair by default', () => {
    render(<Chip>x</Chip>)

    const chip = screen.getByText('x')
    expect(chip.className).toContain('bg-light-secondary-container')
    expect(chip.className).toContain('text-light-on-secondary-container')
  })

  it('switches token pairs by tone', () => {
    const { rerender } = render(<Chip tone="tertiary">Dragging</Chip>)
    expect(screen.getByText('Dragging').className).toContain('bg-light-tertiary-container')

    rerender(<Chip tone="neutral">8 files</Chip>)
    expect(screen.getByText('8 files').className).toContain('bg-light-surface-container-low')
  })

  it('carries the mono-xs design token marker and tabular figures', () => {
    render(<Chip>3</Chip>)
    const chip = screen.getByText('3')

    expect(chip.dataset.designTextToken).toBe('mono-xs')
    expect(chip.className).toContain('tabular-nums')
  })
})
