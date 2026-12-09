import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PanelRail } from './PanelRail'

/**
 * The rails are the layout contract of the whole workspace: fixed width, pointer-transparent column,
 * interactive card. A regression here silently breaks canvas interaction on both 3D screens.
 */
describe('PanelRail', () => {
  it('renders a labelled complementary region', () => {
    render(
      <PanelRail ariaLabel="Project folder explorer">
        <p>content</p>
      </PanelRail>,
    )

    expect(screen.getByRole('complementary', { name: 'Project folder explorer' })).toBeInTheDocument()
  })

  it('holds the pointer-transparent column and the interactive card separately', () => {
    render(
      <PanelRail ariaLabel="Tools">
        <p>content</p>
      </PanelRail>,
    )

    const aside = screen.getByRole('complementary')
    const card = aside.querySelector('article')

    expect(aside.className).toContain('pointer-events-none')
    expect(card?.className).toContain('pointer-events-auto')
  })

  it('is 288px wide, matching the source rail width', () => {
    render(
      <PanelRail ariaLabel="Tools">
        <p>content</p>
      </PanelRail>,
    )

    expect(screen.getByRole('complementary').className).toContain('w-72')
  })

  it('anchors to the left edge by default and the right on request', () => {
    const { rerender } = render(
      <PanelRail ariaLabel="Tools">
        <p>c</p>
      </PanelRail>,
    )
    expect(screen.getByRole('complementary').className).toContain('left-viewport-inset')

    rerender(
      <PanelRail ariaLabel="Tools" side="right">
        <p>c</p>
      </PanelRail>,
    )
    expect(screen.getByRole('complementary').className).toContain('right-viewport-inset')
  })

  it('marks elevated cards as card-elevated and scrolling ones as card-action', () => {
    const { rerender } = render(
      <PanelRail ariaLabel="Tools">
        <p>c</p>
      </PanelRail>,
    )
    expect(screen.getByRole('article').dataset.componentId).toBe('card-elevated')

    rerender(
      <PanelRail ariaLabel="Tools" variant="action">
        <p>c</p>
      </PanelRail>,
    )
    const card = screen.getByRole('article')
    expect(card.dataset.componentId).toBe('card-action')
    expect(card.className).toContain('panel-scroll')
  })

  it('applies the ambient shadow recipe from the design system', () => {
    render(
      <PanelRail ariaLabel="Tools">
        <p>c</p>
      </PanelRail>,
    )

    expect(screen.getByRole('article').className).toContain(
      'shadow-[0_8px_24px_-4px_rgba(25,28,35,0.08),0_2px_6px_-1px_rgba(25,28,35,0.04)]',
    )
  })
})
