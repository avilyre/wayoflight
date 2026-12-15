import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { Character, InventoryEntry } from '@/shared/lib/character'
import { ItemAttributeComparison } from './item-attribute-comparison'

afterEach(cleanup)

const player: Character = {
  id: 'character',
  name: 'Ari',
  modelId: 'male-01',
  level: 1,
  experience: 0,
  gold: 0,
  currentHp: 95,
  maxHp: 100,
  strength: 30.21,
  speed: 30,
  defense: 30.51,
  baseAttributes: { strength: 30.21, speed: 30, defense: 30.51 },
  equipment: { weapon: null, armor: null },
  inventory: [],
  inventoryCapacity: 10,
  inventoryRevision: 0,
}

const item = {
  id: 'entry',
  name: 'Item',
  description: '',
  image: '',
  quantity: 1,
  equippedSlot: null,
}

it('projects every attribute in order and rounds fractional differences to game precision', () => {
  const entry: InventoryEntry = {
    ...item,
    type: 'weapon',
    stackable: false,
    modifiers: { strength: 0.1, defense: -0.12 },
    projectedAttributes: { strength: 30.31, speed: 30, defense: 30.39 },
  }
  render(<ItemAttributeComparison player={player} entry={entry} />)
  expect(screen.getAllByRole('term').map((row) => row.textContent)).toEqual([
    'Vida',
    'Força',
    'Velocidade',
    'Defesa',
  ])
  expect(screen.getByText('30,31 (+0,1)').className).toContain(
    'text-[var(--success)]',
  )
  expect(screen.getByText('30,39 (-0,12)').className).toContain(
    'text-[var(--danger)]',
  )
  expect(screen.getByText('30 (0)').className).toContain(
    'text-[var(--text-tertiary)]',
  )
})

it.each([
  [95, '100/100 (+5)', 'success'],
  [100, '100/100 (0)', 'text-tertiary'],
])('shows effective healing at %s HP', (currentHp, expected, tone) => {
  render(
    <ItemAttributeComparison
      player={{ ...player, currentHp }}
      entry={{
        ...item,
        type: 'consumable',
        stackable: true,
        healing: 30,
        projectedAttributes: null,
      }}
    />,
  )
  expect(screen.getByText(expected).className).toContain(
    `text-[var(--${tone})]`,
  )
})
