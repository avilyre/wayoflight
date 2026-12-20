import { itemDefinition } from '../items/item-catalog.js'
import {
  addItem,
  backpack,
  inventoryCapacity,
  InventoryError,
  maxPostgresInteger,
  removeItem,
  type Entry,
} from '../inventory/inventory-engine.js'
import type { Recipe } from './crafting-catalog.js'

export const craftingErrors = {
  'CRF-01': 400,
  'CRF-02': 404,
  'CRF-03': 409,
  'CRF-04': 409,
  'CRF-05': 500,
} as const

export class CraftingError extends Error {
  constructor(readonly code: keyof typeof craftingErrors) {
    super(code)
  }
}

export function recipeAvailability(recipe: Recipe, entries: Entry[]) {
  const bag = backpack(entries)
  const { stackable } = itemDefinition(recipe.outputItemId)
  const output =
    stackable && bag.find((entry) => entry.itemId === recipe.outputItemId)
  const requirements = recipe.requirements.map(({ itemId, quantity }) => {
    const piles = bag.filter((entry) => entry.itemId === itemId)
    return {
      itemId,
      quantity,
      available: piles.reduce((total, entry) => total + entry.quantity, 0),
      firstSlotFreedAt: piles[0]
        ? Math.ceil(piles[0].quantity / quantity)
        : Infinity,
    }
  })
  const maxByIngredients = Math.min(
    ...requirements.map(({ available, quantity }) =>
      Math.floor(available / quantity),
    ),
    stackable ? maxPostgresInteger : 1,
  )
  const maxQuantity = Math.min(
    maxByIngredients,
    output ? maxPostgresInteger - output.quantity : maxPostgresInteger,
  )
  const minQuantity =
    output || bag.length < inventoryCapacity
      ? 1
      : Math.min(
          ...requirements.map(({ firstSlotFreedAt }) => firstSlotFreedAt),
        )

  return { requirements, maxByIngredients, maxQuantity, minQuantity }
}

export function craftItems(
  recipe: Recipe,
  entries: Entry[],
  quantity: number,
  nextId: () => string,
) {
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > maxPostgresInteger ||
    (!itemDefinition(recipe.outputItemId).stackable && quantity !== 1)
  )
    throw new CraftingError('CRF-01')

  const { maxByIngredients, maxQuantity, minQuantity } = recipeAvailability(
    recipe,
    entries,
  )
  if (quantity > maxByIngredients) throw new CraftingError('CRF-03')
  if (quantity > maxQuantity || quantity < minQuantity)
    throw new InventoryError('INV-08')

  let remainingEntries = entries
  for (const requirement of recipe.requirements) {
    let remaining = requirement.quantity * quantity
    for (const entry of backpack(remainingEntries)) {
      if (entry.itemId !== requirement.itemId) continue
      const consumed = Math.min(entry.quantity, remaining)
      remainingEntries = removeItem(remainingEntries, entry, consumed)
      remaining -= consumed
      if (remaining === 0) break
    }
  }
  return addItem(remainingEntries, recipe.outputItemId, quantity, nextId)
}
