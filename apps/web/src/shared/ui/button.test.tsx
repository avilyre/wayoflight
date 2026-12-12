import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Button } from './button'

it('renders native buttons with the default and requested variants', () => {
  render(
    <>
      <Button>Primary</Button>
      <Button variant="outline">Secondary</Button>
      <Button variant="ghost">Quiet action</Button>
    </>,
  )
  expect(screen.getByRole('button', { name: 'Primary' }).dataset.variant).toBe(
    'solid',
  )
  expect(
    screen.getByRole('button', { name: 'Secondary' }).dataset.variant,
  ).toBe('outline')
  expect(
    screen.getByRole('button', { name: 'Quiet action' }).dataset.variant,
  ).toBe('ghost')
})

it('blocks clicks while loading or disabled and restores the idle button', () => {
  const onClick = vi.fn()
  const { rerender } = render(
    <Button loading loadingLabel="Saving" onClick={onClick}>
      Save
    </Button>,
  )
  const button = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Saving',
  })
  expect(button.getAttribute('aria-busy')).toBe('true')
  expect(
    button.querySelector('[data-slot="spinner"]')?.getAttribute('aria-hidden'),
  ).toBe('true')
  expect(button.disabled).toBe(true)
  fireEvent.click(button)
  expect(onClick).not.toHaveBeenCalled()

  rerender(
    <Button disabled onClick={onClick}>
      Save
    </Button>,
  )
  expect(button.disabled).toBe(true)
  expect(button.querySelector('[data-slot="spinner"]')).toBeNull()
  fireEvent.click(button)
  expect(onClick).not.toHaveBeenCalled()

  rerender(<Button onClick={onClick}>Save</Button>)
  expect(screen.getByRole('button', { name: 'Save' })).toBe(button)
  expect(button.hasAttribute('aria-busy')).toBe(false)
  fireEvent.click(button)
  expect(onClick).toHaveBeenCalledOnce()
})
