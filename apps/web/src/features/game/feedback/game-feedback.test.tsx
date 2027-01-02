import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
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

beforeEach(() => {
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
})

it('presents grants in order and ignores empty grants', () => {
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
  fireEvent.click(screen.getByRole('button', { name: 'Toque para continuar' }))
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

it('groups skill unlocks and shows upgrades separately in queue order', () => {
  function GrantSkills() {
    const feedback = useGameFeedback()!
    return (
      <button
        onClick={() => {
          feedback.showSkillUpdate('upgraded', [])
          feedback.showSkillUpdate('unlocked', [
            { id: 'defensive_stance', level: 5, cooldown: 3 },
            { id: 'counterattack', level: 10, cooldown: 3 },
          ])
          feedback.showSkillUpdate('upgraded', [
            { id: 'power_strike', level: 1, cooldown: 2 },
          ])
          feedback.showItemsAcquired([leaves])
        }}
      >
        Receber
      </button>
    )
  }

  render(
    <GameFeedbackProvider>
      <GrantSkills />
    </GameFeedbackProvider>,
  )
  fireEvent.click(screen.getByText('Receber'))
  expect(screen.getByRole('dialog', { name: 'Nova habilidade' })).toBeTruthy()
  expect(screen.getByText('Postura Defensiva')).toBeTruthy()
  expect(screen.getByText('Contra-ataque')).toBeTruthy()
  expect(screen.getAllByText('Recarga de 3 turnos')).toHaveLength(2)
  expect(screen.queryByText('Golpe Poderoso')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Toque para continuar' }))
  expect(
    screen.getByRole('dialog', { name: 'Habilidade aprimorada' }),
  ).toBeTruthy()
  expect(screen.getByText('Golpe Poderoso')).toBeTruthy()
  expect(screen.getByText('Recarga de 2 turnos')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Toque para continuar' }))
  expect(screen.getByRole('dialog', { name: 'Item obtido' })).toBeTruthy()
})

it('presents gold-only and combined gold and item grants', () => {
  function GrantRewards() {
    const feedback = useGameFeedback()!
    return (
      <button
        onClick={() => {
          feedback.showItemsAcquired([], undefined, 250)
          feedback.showItemsAcquired([leaves], undefined, 1500)
        }}
      >
        Resgatar
      </button>
    )
  }

  render(
    <GameFeedbackProvider>
      <GrantRewards />
    </GameFeedbackProvider>,
  )
  fireEvent.click(screen.getByText('Resgatar'))
  expect(screen.getByRole('dialog', { name: 'Recompensa obtida' })).toBeTruthy()
  expect(screen.getByText('Ouro ×250')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Toque para continuar' }))
  expect(screen.getByRole('dialog', { name: 'Itens obtidos' })).toBeTruthy()
  expect(screen.getByText('Ouro ×1,5k')).toBeTruthy()
  expect(screen.getByText('Folhas ×1')).toBeTruthy()
})
