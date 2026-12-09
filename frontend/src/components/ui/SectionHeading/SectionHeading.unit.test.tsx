import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SectionHeading } from './SectionHeading'

describe('SectionHeading', () => {
  it('renders a level-3 heading by default', () => {
    render(<SectionHeading title="Rotate model" />)

    expect(screen.getByRole('heading', { level: 3, name: 'Rotate model' })).toBeInTheDocument()
  })

  it('renders a level-2 heading on request', () => {
    render(<SectionHeading title="Alignment" level={2} />)

    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
  })

  it('places the trailing action beside the title', () => {
    render(<SectionHeading title="Drag together" action={<button type="button">Reset</button>} />)

    expect(screen.getByRole('heading', { name: 'Drag together' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument()
  })

  it('adds the divider used by grouped panel sections', () => {
    const { container } = render(<SectionHeading title="Future tools" divided />)

    expect((container.firstChild as HTMLElement).className).toContain('border-b')
  })

  it('exposes an id so a section can be labelled', () => {
    render(<SectionHeading title="Projects" id="projects-heading" level={2} />)

    expect(screen.getByRole('heading', { name: 'Projects' })).toHaveAttribute('id', 'projects-heading')
  })
})
