import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StatGrid } from './StatGrid'

/** Nested metadata blocks use tonal stepping rather than borders (design system, Elevation). */
describe('StatGrid', () => {
  const stats = [
    { label: 'Author', value: 'UP 3D (@up_3d)' },
    { label: 'Updated', value: '2026-12-06' },
  ]

  it('renders every label/value pair', () => {
    render(<StatGrid stats={stats} />)

    expect(screen.getByText('Author')).toBeInTheDocument()
    expect(screen.getByText('UP 3D (@up_3d)')).toBeInTheDocument()
    expect(screen.getByText('2026-12-06')).toBeInTheDocument()
  })

  it('lays out two columns by default', () => {
    const { container } = render(<StatGrid stats={stats} />)

    expect(container.querySelector('.grid-cols-2')).toBeTruthy()
  })

  it('supports a three-column variant for project cards', () => {
    const { container } = render(<StatGrid columns={3} stats={[{ label: 'Models', value: '5 3D' }]} />)

    expect(container.querySelector('.grid-cols-3')).toBeTruthy()
  })

  it('keeps numeric values tabular for millimetre and byte readouts', () => {
    render(<StatGrid stats={stats} />)

    expect(screen.getByText('2026-12-06').className).toContain('tabular-nums')
  })

  it('uses the low container fill instead of a border', () => {
    const { container } = render(<StatGrid stats={stats} />)

    const grid = container.querySelector('.grid')
    expect(grid?.className).toContain('bg-light-surface-container-low')
    expect(grid?.className).not.toContain('border')
  })

  it('right-aligns a value when asked', () => {
    render(<StatGrid stats={[{ label: 'Size', value: '14.9 MB', alignEnd: true }]} />)

    expect(screen.getByText('14.9 MB').className).toContain('text-right')
  })
})
