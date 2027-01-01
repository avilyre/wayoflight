import { maxPostgresInteger } from '../inventory/inventory-engine.js'
import { itemDefinition } from '../items/item-catalog.js'

export const maxActiveListings = 5
export const minUnitPrice = 1
export const maxUnitPrice = 999_999

export type MarketCategory = 'equipment' | 'material' | 'consumable'

export const marketErrors = {
  'MKT-01': 400,
  'MKT-02': 400,
  'MKT-03': 409,
  'MKT-04': 409,
  'MKT-05': 404,
  'MKT-06': 409,
  'MKT-07': 409,
  'MKT-08': 409,
  'MKT-09': 409,
  'MKT-10': 409,
  'MKT-11': 500,
} as const

export class MarketError extends Error {
  constructor(readonly code: keyof typeof marketErrors) {
    super(code)
  }
}

export function isTradableItem(itemId: string): boolean {
  const definition = itemDefinition(itemId)
  if ('opensChest' in definition || 'experiencePerUnit' in definition)
    return false
  return true
}

export function marketCategoryForItem(itemId: string): MarketCategory {
  const definition = itemDefinition(itemId)
  if (definition.type === 'weapon' || definition.type === 'armor')
    return 'equipment'
  if (definition.type === 'material') return 'material'
  return 'consumable'
}

export function validateUnitPrice(unitPrice: unknown): number {
  if (
    typeof unitPrice !== 'number' ||
    !Number.isInteger(unitPrice) ||
    unitPrice < minUnitPrice ||
    unitPrice > maxUnitPrice
  )
    throw new MarketError('MKT-02')
  return unitPrice
}

export function calculateTotalPrice(quantity: number, unitPrice: number) {
  const total = quantity * unitPrice
  if (!Number.isSafeInteger(total) || total < 1 || total > maxPostgresInteger)
    throw new MarketError('MKT-01')
  return total
}
