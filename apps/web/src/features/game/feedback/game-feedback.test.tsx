import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { consolidateAcquiredItems } from './consolidate-acquired-items'
import { GameFeedbackProvider, useGameFeedback } from './game-feedback'

const leaves = {
  itemId: 'mat_leaves',
  name: 'Folhas',
  image: 'materials/leaves',
  stackable: true,
  quantity: 1,
}
const sword = {
  itemId: 'sword',
  name: 'Espada',
  image: '',
  stackable: false,
  quantity: 1,
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('groups stacks, keeps individual equipment and leaves inputs unchanged', () => {
  expect(
    consolidateAcquiredItems([
      leaves,
      sword,
      { ...leaves, quantity: 4 },
      sword,
      { ...leaves, quantity: 0 },
    ]),
  ).toEqual([{ ...leaves, quantity: 5 }, sword, sword])
  expect(leaves.quantity).toBe(1)
})

it('presents grants in order and ignores empty grants', () => {
  vi.stubGlobal('HTMLDialogElement', window.HTMLDialogElement)
  for (const [name, open] of [
    ['showModal', true],
    ['close', false],
  ] as const) {
    Object.defineProperty(HTMLDialogElement.prototype, name, {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = open
      },
    })
  }

  function GrantItems() {
    const feedback = useGameFeedback()!
    return (
      <button
        onClick={() => {
          feedback.showItemsAcquired([])
          feedback.showItemsAcquired([leaves])
          feedback.showItemsAcquired([leaves, leaves, sword])
        }}
      >
        Receber
      </button>
    )
  }
  const { rerender } = render(
    <GameFeedbackProvider key="first">
      <GrantItems />
    </GameFeedbackProvider>,
  )
  fireEvent.click(screen.getByText('Receber'))
  expect(screen.getByRole('dialog', { name: 'Item obtido' })).toBeTruthy()
  expect(screen.getByText('Folhas ×1')).toBeTruthy()
  expect(screen.queryByText('Espada', { exact: true })).toBeNull()
  fireEvent.click(
    screen.getByRole('button', { name: 'Fechar feedback de itens' }),
  )
  expect(screen.getByRole('dialog', { name: 'Itens obtidos' })).toBeTruthy()
  expect(screen.getByText('Folhas ×2')).toBeTruthy()
  expect(screen.getByText('Espada', { exact: true })).toBeTruthy()
  expect(screen.queryByText('Espada ×1')).toBeNull()
  rerender(
    <GameFeedbackProvider key="second">
      <GrantItems />
    </GameFeedbackProvider>,
  )
  expect(screen.queryByRole('dialog')).toBeNull()
})
