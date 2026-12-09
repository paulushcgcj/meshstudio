import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PillToggleGroup } from './PillToggleGroup'

const options = [
  { value: 'grid', label: 'Grid', icon: 'grid_view', ariaLabel: 'Grid view' },
  { value: 'list', label: 'List', icon: 'view_list', ariaLabel: 'List view' },
]

describe('PillToggleGroup', () => {
  it('groups its options under the supplied name', () => {
    render(<PillToggleGroup ariaLabel="Layout" options={options} value="grid" onChange={vi.fn()} />)

    expect(screen.getByRole('group', { name: 'Layout' })).toBeInTheDocument()
  })

  it('marks the active option and leaves the others unpressed', () => {
    render(<PillToggleGroup ariaLabel="Layout" options={options} value="list" onChange={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Grid view' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('reports the clicked value', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<PillToggleGroup ariaLabel="Layout" options={options} value="grid" onChange={onChange} />)

    await user.click(screen.getByRole('button', { name: 'List view' }))

    expect(onChange).toHaveBeenCalledWith('list')
  })

  it('renders the icon glyphs as hidden decoration', () => {
    const { container } = render(
      <PillToggleGroup ariaLabel="Layout" options={options} value="grid" onChange={vi.fn()} />,
    )

    const glyph = container.querySelector('.material-symbols-outlined')
    expect(glyph?.textContent).toBe('grid_view')
    expect(glyph?.getAttribute('aria-hidden')).toBe('true')
  })

  it('switches to the monospace token for code-flavoured labels', () => {
    render(
      <PillToggleGroup
        ariaLabel="Mode"
        mono
        options={[{ value: 'info', label: 'info.md' }]}
        value="info"
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: 'info.md' }).className).toContain('font-mono')
  })
})
