import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Breadcrumb } from './Breadcrumb'
import { renderWithRouter } from '../../../test/harness'

describe('Breadcrumb', () => {
  const crumbs = [
    { to: '/folders' as const, label: '3d-printing', icon: 'folder_open' },
    { to: '/folders' as const, label: 'makerworld' },
    { to: null, label: 'Lightweight Parametric HueForge Frame', icon: 'description' },
  ]

  it('is a labelled navigation landmark', () => {
    renderWithRouter(<Breadcrumb crumbs={crumbs} />)

    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument()
  })

  it('uses an ordered list so reading order matches visual order', () => {
    renderWithRouter(<Breadcrumb crumbs={crumbs} />)

    expect(screen.getByRole('list')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('marks only the final step as the current page', () => {
    renderWithRouter(<Breadcrumb crumbs={crumbs} />)

    const current = screen.getAllByRole('listitem').filter((li) => li.getAttribute('aria-current') === 'page')
    expect(current).toHaveLength(1)
    expect(current[0].textContent).toContain('Lightweight Parametric HueForge Frame')
  })

  it('renders earlier steps as real navigable links', () => {
    renderWithRouter(<Breadcrumb crumbs={crumbs} />)

    const links = screen.getAllByRole('link')
    expect(links.length).toBeGreaterThanOrEqual(2)
    expect(links[0]).toHaveAttribute('href', '/folders')
  })

  it('does not turn the current page into a link', () => {
    renderWithRouter(<Breadcrumb crumbs={crumbs} />)

    for (const link of screen.getAllByRole('link')) {
      expect(link.textContent).not.toContain('Lightweight Parametric HueForge Frame')
    }
  })

  it('runs the activation handler for the current document step', async () => {
    const user = userEvent.setup()
    const onActivate = vi.fn()
    renderWithRouter(<Breadcrumb crumbs={[{ ...crumbs[2], onActivate }]} />)

    await user.click(screen.getByRole('button', { name: /Show details for/ }))

    expect(onActivate).toHaveBeenCalledTimes(1)
  })

  it('hides the decorative chevrons from assistive tech', () => {
    const { container } = renderWithRouter(<Breadcrumb crumbs={crumbs} />)

    const glyphs = [...container.querySelectorAll('.material-symbols-outlined')]
    expect(glyphs.length).toBeGreaterThan(0)
    for (const glyph of glyphs) {
      expect(glyph.getAttribute('aria-hidden')).toBe('true')
    }
  })
})
