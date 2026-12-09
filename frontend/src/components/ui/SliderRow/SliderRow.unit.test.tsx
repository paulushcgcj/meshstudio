import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SliderRow } from './SliderRow'

/**
 * The Stitch source wrapped a bare range input in a `<label>` with no `for`, so several AT announce
 * the slider without its name. The port binds them explicitly; this is the regression guard.
 */
function setup(overrides: Partial<Parameters<typeof SliderRow>[0]> = {}) {
  const onChange = vi.fn<(value: number) => void>()
  const props = {
    label: 'Yaw (Y)',
    value: 25,
    min: -180,
    max: 180,
    displayValue: '25°',
    onChange,
    ...overrides,
  }
  render(<SliderRow {...props} />)
  return { ...props, onChange }
}

describe('SliderRow', () => {
  it('exposes the slider under its visible label', () => {
    setup()

    expect(screen.getByRole('slider', { name: /Yaw \(Y\)/ })).toBeInTheDocument()
  })

  it('reports the formatted value including its unit', () => {
    setup({ displayValue: '-90°' })

    expect(screen.getByRole('slider')).toHaveAccessibleName(/Yaw \(Y\)/)
    expect(screen.getByText('-90°')).toBeInTheDocument()
  })

  it('publishes a screen-reader value text distinct from the raw number', () => {
    setup({ value: 45, displayValue: '45°', ariaValueText: '45 degrees' })

    expect(screen.getByRole('slider').getAttribute('aria-valuetext')).toBe('45 degrees')
  })

  it('coerces the input value to a number before calling back', () => {
    // jsdom does not implement range keyboard stepping, so the value is set directly. The
    // behaviour under test is the `Number(...)` coercion in the component's onChange handler.
    const props = setup()
    const slider = screen.getByRole('slider')

    fireEvent.change(slider, { target: { value: '90' } })

    expect(props.onChange).toHaveBeenCalledTimes(1)
    expect(props.onChange.mock.calls[0][0]).toBe(90)
    expect(typeof props.onChange.mock.calls[0][0]).toBe('number')
  })

  it('uses the declared step so plate rotation snaps by 5', () => {
    setup({ step: 5, value: 45, displayValue: '45°' })

    expect(screen.getByRole('slider')).toHaveAttribute('step', '5')
  })

  it('carries the continuous-slider design-system marker', () => {
    setup()

    const marked = document.querySelector('[data-component-id="slider-continuous"]')

    expect(marked).not.toBeNull()
    expect(marked?.getAttribute('data-component-type')).toBe('slider')
    expect(marked?.getAttribute('data-component-variant')).toBe('continuous')
  })
})
