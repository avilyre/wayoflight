import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ImageActionButton } from './image-action-button'

afterEach(cleanup)

it('renders a named native button with a decorative image and honors disabled', () => {
  const click = vi.fn()
  const { rerender } = render(
    <ImageActionButton
      label="Inventário"
      image="/backpack.webp"
      onClick={click}
    />,
  )
  const button = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Inventário',
  })
  expect(button.type).toBe('button')
  expect(button.classList.contains('size-12')).toBe(true)
  expect(button.classList.contains('rounded-full')).toBe(true)
  expect(button.querySelector('img')?.getAttribute('alt')).toBe('')
  expect(button.querySelector('img')?.classList.contains('size-11')).toBe(true)
  fireEvent.click(button)
  expect(click).toHaveBeenCalledOnce()
  rerender(
    <ImageActionButton
      size="medium"
      label="Inventário"
      image="/backpack.webp"
      onClick={click}
      disabled
    />,
  )
  expect(button.classList.contains('size-11')).toBe(true)
  expect(button.querySelector('img')?.classList.contains('size-9')).toBe(true)
  fireEvent.click(button)
  expect(click).toHaveBeenCalledOnce()
})
