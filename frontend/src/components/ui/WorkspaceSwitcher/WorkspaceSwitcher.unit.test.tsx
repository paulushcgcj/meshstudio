import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'
import { renderWithRouter } from '../../../test/harness'

describe('WorkspaceSwitcher', () => {
  it('offers the three workspace views', () => {
    renderWithRouter(<WorkspaceSwitcher active="viewer" projectAddress="/3d-printing/makerworld/3381811" />)

    expect(screen.getByRole('navigation', { name: 'Workspace views' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '3D Viewer' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Assembly Studio' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'info.md' })).toBeInTheDocument()
  })

  it('carries the active project into every target so screens stay scoped', () => {
    renderWithRouter(<WorkspaceSwitcher active="viewer" projectAddress="/3d-printing/makerworld/2910442" />)

    expect(screen.getByRole('link', { name: 'Assembly Studio' })).toHaveAttribute(
      'href',
      '/assembly?project=%2F3d-printing%2Fmakerworld%2F2910442',
    )
    expect(screen.getByRole('link', { name: 'info.md' })).toHaveAttribute(
      'href',
      '/info?project=%2F3d-printing%2Fmakerworld%2F2910442',
    )
  })

  it('marks the current view with aria-current and no other', () => {
    renderWithRouter(<WorkspaceSwitcher active="assembly" projectAddress="/3d-printing/makerworld/3381811" />)

    expect(screen.getByRole('link', { name: 'Assembly Studio' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: '3D Viewer' })).not.toHaveAttribute('aria-current')
  })

  it.each(['viewer', 'assembly', 'info'] as const)(
    'renders %s with the active pill treatment',
    (active) => {
      renderWithRouter(<WorkspaceSwitcher active={active} projectAddress="/3d-printing/makerworld/3381811" />)

      const activeLink = screen.getByRole('link', { name: (name) => name.toLowerCase().includes(
        active === 'viewer' ? '3d viewer' : active === 'assembly' ? 'assembly' : 'info',
      ) })
      expect(activeLink.className).toContain('bg-light-primary')
    },
  )
})
