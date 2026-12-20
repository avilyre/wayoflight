import type { Character, InventoryEntry } from '@/shared/lib/character'
import type { AcquiredItem } from '../feedback/acquired-item'

export const categories = [
  ['equipment', 'Equipamentos'],
  ['material', 'Materiais'],
  ['consumable', 'Consumíveis'],
] as const

export interface CraftRecipe {
  id: string
  category: (typeof categories)[number][0]
  item: InventoryEntry
  requirements: {
    itemId: string
    name: string
    image: string
    quantity: number
    available: number
  }[]
  minQuantity: number | null
  maxQuantity: number
  maxByIngredients: number
}

export interface CraftCatalog {
  characterId: string
  revision: number
  recipes: CraftRecipe[]
}

interface CraftCommand {
  characterId: string
  revision: number
  recipeId: string
  quantity: number
}

export class CraftRequestError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

async function requestCrafting<T>(
  body?: CraftCommand,
  signal?: AbortSignal,
): Promise<T> {
  const timeout = AbortSignal.timeout(10_000)
  try {
    const response = await fetch('/api/characters/me/crafting', {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body && JSON.stringify(body),
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    })
    if (response.status === 401) throw new CraftRequestError('AUTH-06')
    const data = await response.json()
    if (!response.ok) throw new CraftRequestError(data?.error?.code ?? 'CRF-05')
    return data
  } catch (error) {
    if (error instanceof CraftRequestError) throw error
    throw new CraftRequestError('CHAR-10')
  }
}

export function readCrafting(signal: AbortSignal) {
  return requestCrafting<CraftCatalog>(undefined, signal)
}

export function buildItem(command: CraftCommand) {
  return requestCrafting<{ character: Character; acquired: AcquiredItem }>(
    command,
  )
}
