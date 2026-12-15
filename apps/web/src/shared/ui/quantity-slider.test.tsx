import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { QuantitySlider } from './quantity-slider'

afterEach(cleanup)

it.each([
  [0, 5, 1, '0%'],
  [3, 5, 3, '50%'],
  [9, 5, 5, '100%'],
  [4, 1, 1, '0%'],
])('clamps %s within the stack of %s', (value, max, selected, fill) => {
  render(
    <QuantitySlider id="quantity" value={value} max={max} onChange={vi.fn()} />,
  )
  const slider = screen.getByRole<HTMLInputElement>('slider', {
    name: 'Quantidade',
  })
  expect(slider.min).toBe('1')
  expect(slider.max).toBe(String(max))
  expect(slider.step).toBe('1')
  expect(slider.valueAsNumber).toBe(selected)
  expect(slider.style.getPropertyValue('--quantity-slider-fill')).toBe(fill)
  expect(screen.getByLabelText('Quantidade selecionada').textContent).toBe(
    `${selected}x`,
  )
  expect(slider.disabled).toBe(max === 1)
})

it('emits a number and disables interaction while pending', () => {
  const onChange = vi.fn()
  const { rerender } = render(
    <QuantitySlider id="quantity" value={1} max={5} onChange={onChange} />,
  )
  const slider = screen.getByRole<HTMLInputElement>('slider')
  fireEvent.change(slider, { target: { value: '4' } })
  expect(onChange).toHaveBeenCalledExactlyOnceWith(4)
  rerender(
    <QuantitySlider
      id="quantity"
      value={4}
      max={5}
      onChange={onChange}
      disabled
    />,
  )
  expect(slider.disabled).toBe(true)
})
