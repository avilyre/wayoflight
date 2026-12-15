import { uuidPattern } from '../request-validation.js'
import type { Action } from './inventory-engine.js'

export interface InventoryCommand {
  characterId: string
  entryId: string
  revision: number
  quantity?: number
}

export function parseInventoryCommand(
  action: Action,
  input: unknown,
): InventoryCommand | null {
  const body = input as Record<string, unknown> | undefined
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null
  const { characterId, entryId, revision, quantity } = body
  const hasQuantity = Object.hasOwn(body, 'quantity')
  const acceptsQuantity = action === 'use' || action === 'discard'
  if (
    typeof characterId !== 'string' ||
    !uuidPattern.test(characterId) ||
    typeof entryId !== 'string' ||
    !uuidPattern.test(entryId) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    Object.keys(body).length !== (hasQuantity ? 4 : 3) ||
    (hasQuantity && (!acceptsQuantity || typeof quantity !== 'number')) ||
    (action === 'discard' && !hasQuantity)
  )
    return null

  return {
    characterId,
    entryId,
    revision,
    quantity: typeof quantity === 'number' ? quantity : undefined,
  }
}
