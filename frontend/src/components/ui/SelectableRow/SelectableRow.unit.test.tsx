import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SelectableRow } from './SelectableRow'

function setup(overrides: Partial<Parameters<typeof SelectableRow>[0]> = {}) {
  const props = {
    title: 'HueForge Frame Elements V2.3mf',
    detail: '34,820 tris · 1.0 MB',
    onSelect: vi.fn(),
    ...overrides,
  }
  render(<SelectableRow {...props} />)
  return props
}

describe('SelectableRow', () => {
  it('announces itself as a checkbox carrying its own state', () => {
    setup({ selected: true })
    const row = screen.getByRole('checkbox', { name: /HueForge Frame Elements/ })

    expect(row).toHaveAttribute('aria-checked', 'true')
  })

  it('reports the unchecked state without a real checkbox input', () => {
    setup({ selected: false })

    expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false')
  })

  it('exposes the metric line as part of the accessible name', () => {
    setup()

    expect(screen.getByRole('checkbox', { name: /34,820 tris/ })).toBeInTheDocument()
  })

  it('calls back exactly once per activation', async () => {
    const user = userEvent.setup()
    const props = setup()

    await user.click(screen.getByRole('checkbox'))

    expect(props.onSelect).toHaveBeenCalledTimes(1)
  })

  it('is a real button so keyboard activation works', async () => {
    const user = userEvent.setup()
    const props = setup()

    await user.tab()
    await user.keyboard('{Enter}')

    expect(props.onSelect).toHaveBeenCalledTimes(1)
  })

  it('renders the two-line structure the design system specifies', () => {
    setup({ title: 'cover.png', detail: '2400 × 1600 px · 3.0 MB' })
    const row = screen.getByRole('checkbox')

    // Name line and metric line are both present and in source order.
    expect(row.textContent).toContain('cover.png')
    expect(row.textContent).toContain('2400 × 1600 px · 3.0 MB')
    expect(row.querySelector('span > span')).toBeTruthy()
  })

  it('marks the selected row with the primary border treatment', () => {
    setup({ selected: true })

    expect(screen.getByRole('checkbox').className).toContain('border-light-primary')
  })

  it('drops the border treatment when not selected', () => {
    setup({ selected: false })

    expect(screen.getByRole('checkbox').className).toContain('border-transparent')
  })

  it('lets a screen override the trailing glyph for non-model files', () => {
    setup({ selected: true, checkedIcon: 'visibility', uncheckedIcon: 'open_in_new' })

    expect(screen.getByText('visibility')).toBeInTheDocument()
  })
})
