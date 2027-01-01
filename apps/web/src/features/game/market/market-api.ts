import type { Character, InventoryEntry } from '@/shared/lib/character'
import type { AcquiredItem } from '../feedback/acquired-item'

export const marketCategories = [
  ['equipment', 'Equipamentos'],
  ['material', 'Materiais'],
  ['consumable', 'Consumíveis'],
] as const

export type MarketCategory = (typeof marketCategories)[number][0]

export const maxUnitPrice = 999_999

export interface MarketListing {
  id: string
  category: MarketCategory
  unitPrice: number
  quantity: number
  isOwnListing: boolean
  createdAt: string
  item: InventoryEntry
}

export interface MarketListResponse {
  listings: MarketListing[]
}

export interface MyStoreResponse {
  listings: MarketListing[]
  maxListings: number
}

export class MarketRequestError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

export function isTradableInventoryEntry(entry: InventoryEntry) {
  return !('opensChest' in entry) && !('experiencePerUnit' in entry)
}

export function canReceiveMarketItem(
  player: Character,
  item: Pick<InventoryEntry, 'itemId' | 'name' | 'stackable'>,
) {
  if (player.inventory.length < player.inventoryCapacity) return true
  return (
    item.stackable &&
    player.inventory.some((entry) =>
      item.itemId && entry.itemId
        ? entry.itemId === item.itemId
        : entry.name === item.name,
    )
  )
}

async function requestMarket<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const timeout = AbortSignal.timeout(10_000)
  try {
    const response = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    })
    if (response.status === 401) throw new MarketRequestError('AUTH-06')
    const data = await response.json()
    if (!response.ok)
      throw new MarketRequestError(data?.error?.code ?? 'MKT-11')
    return data
  } catch (error) {
    if (error instanceof MarketRequestError) throw error
    throw new MarketRequestError('CHAR-10')
  }
}

export function readMarketListings(signal: AbortSignal) {
  return requestMarket<MarketListResponse>(
    '/api/characters/me/market',
    undefined,
    signal,
  )
}

export function readMyStore(signal: AbortSignal) {
  return requestMarket<MyStoreResponse>(
    '/api/characters/me/market/store',
    undefined,
    signal,
  )
}

export function createMarketListing(command: {
  characterId: string
  revision: number
  entryId: string
  quantity: number
  unitPrice: number
}) {
  return requestMarket<{ character: Character; listing: MarketListing }>(
    '/api/characters/me/market/listings',
    command,
  )
}

export function removeMarketListing(
  listingId: string,
  command: { characterId: string; revision: number },
) {
  return requestMarket<{ character: Character }>(
    `/api/characters/me/market/listings/${listingId}/remove`,
    command,
  )
}

export function buyMarketListing(
  listingId: string,
  command: { characterId: string; revision: number; quantity: number },
) {
  return requestMarket<{
    character: Character
    acquired: AcquiredItem
    listing: MarketListing | null
  }>(`/api/characters/me/market/listings/${listingId}/buy`, command)
}
