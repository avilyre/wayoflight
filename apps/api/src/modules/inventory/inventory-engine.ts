import {
  effectiveStats,
  type Attributes,
} from '../characters/character-stats.js'
import { itemDefinition, type Slot } from '../items/item-catalog.js'

export const inventoryCapacity = 10
export const maxPostgresInteger = 2_147_483_647

export interface Entry {
  id: string
  itemId: string
  quantity: number
  equippedSlot: Slot | null
}

export interface InventoryState {
  entries: Entry[]
  currentHp: number
  maxHp: number
}

export type Action = 'equip' | 'unequip' | 'use' | 'discard'

export const inventoryErrors = {
  'INV-01': 400,
  'INV-02': 404,
  'INV-03': 409,
  'INV-04': 409,
  'INV-05': 409,
  'INV-06': 409,
  'INV-07': 409,
  'INV-08': 409,
  'INV-09': 500,
  'INV-10': 409,
  'INV-11': 409,
  'INV-12': 409,
  'INV-13': 409,
} as const
export class InventoryError extends Error {
  constructor(readonly code: keyof typeof inventoryErrors) {
    super(code)
  }
}

export function backpack(entries: Entry[]) {
  return entries.filter((entry) => entry.equippedSlot === null)
}

function validateQuantity(quantity: number) {
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > maxPostgresInteger
  )
    throw new InventoryError('INV-01')
}

export function addItem(
  entries: Entry[],
  itemId: string,
  quantity: number,
  nextId: () => string,
): Entry[] {
  validateQuantity(quantity)
  const { stackable } = itemDefinition(itemId)
  const pile =
    stackable && backpack(entries).find((entry) => entry.itemId === itemId)
  if (pile) {
    validateQuantity(pile.quantity + quantity)
    return entries.map((entry) =>
      entry === pile ? { ...entry, quantity: pile.quantity + quantity } : entry,
    )
  }
  const count = stackable ? 1 : quantity
  if (backpack(entries).length + count > inventoryCapacity)
    throw new InventoryError('INV-08')
  return [
    ...entries,
    ...Array.from({ length: count }, () => ({
      id: nextId(),
      itemId,
      quantity: stackable ? quantity : 1,
      equippedSlot: null,
    })),
  ]
}

export function removeItem(entries: Entry[], entry: Entry, quantity: number) {
  validateQuantity(quantity)
  if (entry.equippedSlot) throw new InventoryError('INV-07')
  if (quantity > entry.quantity) throw new InventoryError('INV-04')
  return entries.flatMap((candidate) => {
    if (candidate.id !== entry.id) return [candidate]
    if (quantity === candidate.quantity) return []
    return [{ ...candidate, quantity: candidate.quantity - quantity }]
  })
}

export function projectEquipment(
  entries: Entry[],
  entry: Entry,
  action: 'equip' | 'unequip',
): Entry[] {
  const { type } = itemDefinition(entry.itemId)
  const isEquipped = entry.equippedSlot !== null
  const alreadyEquipped = action === 'equip' && isEquipped
  const alreadyUnequipped = action === 'unequip' && !isEquipped
  if (
    (type !== 'weapon' && type !== 'armor') ||
    alreadyEquipped ||
    alreadyUnequipped
  )
    throw new InventoryError('INV-05')
  return entries.map((candidate) => {
    if (candidate.id === entry.id)
      return { ...candidate, equippedSlot: action === 'equip' ? type : null }
    if (action === 'equip' && candidate.equippedSlot === type)
      return { ...candidate, equippedSlot: null }
    return candidate
  })
}

export function applyInventoryAction(
  state: InventoryState,
  action: Action,
  id: string,
  quantity = 1,
): InventoryState {
  const entry = state.entries.find((entry) => entry.id === id)
  if (!entry) throw new InventoryError('INV-02')
  if (action === 'equip' || action === 'unequip') {
    const entries = projectEquipment(state.entries, entry, action)
    if (action === 'unequip' && backpack(entries).length > inventoryCapacity)
      throw new InventoryError('INV-08')
    return { ...state, entries }
  }
  if (action === 'discard')
    return { ...state, entries: removeItem(state.entries, entry, quantity) }

  const item = itemDefinition(entry.itemId)
  if (item.type !== 'consumable') throw new InventoryError('INV-05')
  if ('experiencePerUnit' in item)
    return { ...state, entries: removeItem(state.entries, entry, quantity) }
  if (!('healing' in item)) throw new InventoryError('INV-05')
  if (state.currentHp >= state.maxHp) throw new InventoryError('INV-06')
  const entries = removeItem(state.entries, entry, quantity)
  const usefulQuantity = Math.ceil(
    (state.maxHp - state.currentHp) / item.healing,
  )
  if (quantity > usefulQuantity) throw new InventoryError('INV-10')
  return {
    ...state,
    currentHp: Math.min(state.maxHp, state.currentHp + item.healing * quantity),
    entries,
  }
}

export function effectiveAttributes(
  base: Attributes,
  entries: Entry[],
): Attributes {
  const modifiers = entries.flatMap((entry) => {
    if (!entry.equippedSlot) return []
    const item = itemDefinition(entry.itemId)
    return 'modifiers' in item ? [item.modifiers] : []
  })
  return effectiveStats(base, modifiers)
}
