import { expect, it } from 'vitest'
import { itemDefinition } from '../items/item-catalog.js'
import type { Entry } from '../inventory/inventory-engine.js'
import { recipes } from './crafting-catalog.js'
import { craftItems, recipeAvailability } from './crafting-engine.js'

function entry(itemId: string, quantity: number, id = itemId): Entry {
  return { itemId, quantity, id, equippedSlot: null }
}

const sword = recipes.find(({ id }) => id === 'craft_simple_sword')!
const fiber = recipes.find(({ id }) => id === 'craft_fiber')!

it('contains 22 unique, valid legacy recipes in the supported categories', () => {
  expect(new Set(recipes.map(({ id }) => id)).size).toBe(22)
  expect(
    Object.fromEntries(
      ['weapon', 'armor', 'material', 'consumable'].map((type) => [
        type,
        recipes.filter(
          ({ outputItemId }) => itemDefinition(outputItemId).type === type,
        ).length,
      ]),
    ),
  ).toEqual({ weapon: 8, armor: 8, material: 3, consumable: 3 })
  for (const recipe of recipes) {
    const ingredients = recipe.requirements.map(({ itemId, quantity }) => {
      expect(itemDefinition(itemId).type).toBe('material')
      expect(quantity).toBeGreaterThan(0)
      expect(itemId).not.toBe(recipe.outputItemId)
      return itemId
    })
    expect(new Set(ingredients).size).toBe(ingredients.length)
  }
})

it('consumes ingredient piles, merges output and leaves the input immutable', () => {
  const before = [
    entry('mat_flax', 3),
    entry('mat_flax', 4, 'second'),
    entry('mat_fiber', 2),
  ]
  expect(craftItems(fiber, before, 2, () => 'new')).toEqual([
    entry('mat_flax', 3, 'second'),
    entry('mat_fiber', 4),
  ])
  expect(before.map(({ quantity }) => quantity)).toEqual([3, 4, 2])
})

it('enforces the lower quantity bound needed to free a backpack slot', () => {
  const full = [
    entry('mat_flax', 6),
    ...Array.from({ length: 9 }, (_, i) =>
      entry('weapon_simple_sword', 1, String(i)),
    ),
  ]
  expect(recipeAvailability(fiber, full)).toMatchObject({
    minQuantity: 3,
    maxQuantity: 3,
  })
  expect(() => craftItems(fiber, full, 2, () => 'new')).toThrow('INV-08')
  expect(craftItems(fiber, full, 3, () => 'new')).toContainEqual(
    entry('mat_fiber', 3, 'new'),
  )
})

it('rejects insufficient ingredients, invalid amounts and overflow', () => {
  expect(() => craftItems(sword, [], 1, () => 'new')).toThrow('CRF-03')
  for (const quantity of [0, -1, 0.5, 2, 2_147_483_648])
    expect(() => craftItems(sword, [], quantity, () => 'new')).toThrow('CRF-01')
  expect(() =>
    craftItems(
      fiber,
      [entry('mat_flax', 2), entry('mat_fiber', 2_147_483_647)],
      1,
      () => 'new',
    ),
  ).toThrow('INV-08')
})
