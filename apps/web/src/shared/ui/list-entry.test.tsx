import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ListEntry } from './list-entry'

afterEach(cleanup)

it('renders the complete description and image without adding an interactive row', () => {
  render(
    <ListEntry
      icon={<img src="/slime.webp" alt="Ícone do Slime" />}
      title="Slime"
      description="Uma criatura gelatinosa."
    />,
  )
  expect(screen.getByText('Slime')).toBeTruthy()
  const description = screen.getByText('Uma criatura gelatinosa.')
  expect(description).toBeTruthy()
  expect(description.className).toContain('line-clamp-2')
  expect(screen.getByRole('img').getAttribute('src')).toBe('/slime.webp')
  expect(screen.queryByRole('button')).toBeNull()
})

it('can render an entry with only an icon and title', () => {
  const { container } = render(<ListEntry icon={null} title="Folhas" />)
  expect(container.textContent).toBe('Folhas')
})

it('exposes independently clickable row and action buttons', () => {
  const open = vi.fn()
  const equip = vi.fn()
  render(
    <ListEntry
      icon={null}
      title="Pedra Fundamental"
      onClick={open}
      action={
        <button type="button" onClick={equip}>
          Equipar
        </button>
      }
    />,
  )
  const row = screen.getByRole('button', { name: 'Pedra Fundamental' })
  const action = screen.getByRole('button', { name: 'Equipar' })
  expect(row.contains(action)).toBe(false)
  fireEvent.click(action)
  expect(equip).toHaveBeenCalledOnce()
  expect(open).not.toHaveBeenCalled()
  fireEvent.click(row)
  expect(open).toHaveBeenCalledOnce()
})

it('sets data-slot="list-entry" across static, button, and split action variants', () => {
  const { container, rerender } = render(
    <ListEntry icon={<span>i</span>} title="Static row" />,
  )
  expect(container.querySelector('[data-slot="list-entry"]')?.tagName).toBe(
    'DIV',
  )

  rerender(
    <ListEntry icon={<span>i</span>} title="Button row" onClick={vi.fn()} />,
  )
  expect(container.querySelector('[data-slot="list-entry"]')?.tagName).toBe(
    'BUTTON',
  )

  rerender(
    <ListEntry
      icon={<span>i</span>}
      title="Split row"
      onClick={vi.fn()}
      action={<button type="button">Action</button>}
      buttonProps={{ 'aria-disabled': true }}
    />,
  )
  const split = container.querySelector('[data-slot="list-entry"]')
  expect(split?.tagName).toBe('DIV')
  expect(split?.className).not.toContain('hover:border-[var(--gold-primary)]')
  const trigger = screen.getByRole('button', { name: /Split row/ })
  expect(trigger.getAttribute('aria-disabled')).toBe('true')
  expect(trigger.className).toContain('aria-disabled:opacity-50')
})
