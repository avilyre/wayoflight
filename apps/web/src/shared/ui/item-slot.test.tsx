import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ItemSlot } from './item-slot'

afterEach(cleanup)

it('renders empty and equipped spaces without adding tab stops', () => {
  render(
    <>
      <ItemSlot label="Espaço vazio" />
      <ItemSlot label="Arma">
        <img src="/sword.webp" alt="" />
      </ItemSlot>
    </>,
  )
  expect(screen.getByText('Espaço vazio')).toBeTruthy()
  expect(
    screen
      .getByText('Arma')
      .parentElement?.querySelector('img')
      ?.getAttribute('src'),
  ).toBe('/sword.webp')
  expect(screen.queryByRole('button')).toBeNull()
})

it('shows a lock and prevents interaction even when given an action', () => {
  const onClick = vi.fn()
  render(
    <ItemSlot label="Espaço bloqueado" locked onClick={onClick}>
      <img src="/sword.webp" alt="" />
    </ItemSlot>,
  )
  const slot = screen.getByText('Espaço bloqueado').parentElement!
  expect(slot.querySelector('img')?.getAttribute('src')).toBe(
    '/assets/interface/padlock.webp',
  )
  expect(screen.queryByRole('button')).toBeNull()
  fireEvent.click(slot)
  expect(onClick).not.toHaveBeenCalled()
})

it('exposes a named native button for an action and honors disabled', () => {
  const onClick = vi.fn()
  const view = (disabled: boolean) => (
    <ItemSlot label="Espada" onClick={onClick} disabled={disabled}>
      <img src="/sword.webp" alt="" />
    </ItemSlot>
  )
  const { rerender } = render(view(false))
  const button = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Espada',
  })
  expect(button.type).toBe('button')
  button.focus()
  expect(document.activeElement).toBe(button)
  fireEvent.click(button)
  expect(onClick).toHaveBeenCalledOnce()
  rerender(view(true))
  expect(button.disabled).toBe(true)
  fireEvent.click(button)
  expect(onClick).toHaveBeenCalledOnce()
})
