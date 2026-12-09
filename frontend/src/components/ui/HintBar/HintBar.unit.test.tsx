import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HintBar } from './HintBar'

describe('HintBar', () => {
  it('shows mode-dependent copy', () => {
    render(<HintBar text="Drag to orbit · Scroll to zoom" />)

    expect(screen.getByText('Drag to orbit · Scroll to zoom')).toBeInTheDocument()
  })

  it('never intercepts canvas pointer events', () => {
    const { container } = render(<HintBar text="x" />)

    const wrapper = container.firstChild as HTMLElement
    expect(wrapper.className).toContain('pointer-events-none')
  })
})
