import type { StoredCharacter } from '../characters/character-transaction.js'
import { remainingExperience } from '../characters/character-progression.js'
import { presentInventoryEntry } from '../inventory/inventory-presenter.js'
import { marketCategoryForItem, maxActiveListings } from './market-engine.js'
import type { StoredListing } from './market-store.js'

export function presentMarketListing(
  viewer: StoredCharacter,
  listing: StoredListing,
) {
  const base = {
    strength: viewer.strength,
    defense: viewer.defense,
    speed: viewer.speed,
  }
  const item = presentInventoryEntry(
    base,
    viewer.entries,
    {
      id: listing.id,
      itemId: listing.itemId,
      quantity: listing.quantity,
      equippedSlot: null,
    },
    remainingExperience(viewer),
    true,
  )
  return {
    id: listing.id,
    category: marketCategoryForItem(listing.itemId),
    unitPrice: listing.unitPrice,
    quantity: listing.quantity,
    isOwnListing: listing.sellerCharacterId === viewer.id,
    createdAt: listing.createdAt.toISOString(),
    item,
  }
}

export function presentMarketListings(
  viewer: StoredCharacter,
  listings: StoredListing[],
) {
  return {
    listings: listings.map((listing) => presentMarketListing(viewer, listing)),
  }
}

export function presentMyStore(
  viewer: StoredCharacter,
  listings: StoredListing[],
) {
  return {
    listings: listings.map((listing) => presentMarketListing(viewer, listing)),
    maxListings: maxActiveListings,
  }
}
