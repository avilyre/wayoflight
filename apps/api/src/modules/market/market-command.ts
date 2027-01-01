import { randomUUID } from 'node:crypto'
import type { Pool, PoolClient } from 'pg'
import {
  presentCharacter,
  readCharacter,
  updateCharacterInventory,
} from '../characters/character-store.js'
import {
  characterTransaction,
  type StoredCharacter,
} from '../characters/character-transaction.js'
import { activeCombat } from '../combat/combat-store.js'
import { describeAcquisition } from '../inventory/inventory-acquisition.js'
import {
  addItem,
  InventoryError,
  maxPostgresInteger,
  removeItem,
} from '../inventory/inventory-engine.js'
import { persistEntries } from '../inventory/inventory-store.js'
import { readPosition } from '../locations/exploration-store.js'
import { readRewards } from '../rewards/reward-store.js'
import {
  calculateTotalPrice,
  isTradableItem,
  MarketError,
  maxActiveListings,
  validateUnitPrice,
} from './market-engine.js'
import { presentMarketListing } from './market-presenter.js'
import {
  countSellerListings,
  deleteListing,
  insertListing,
  lockListing,
  readListingSellerUser,
  updateListingQuantity,
} from './market-store.js'

export interface CreateListingCommand {
  characterId: string
  revision: number
  entryId: string
  quantity: number
  unitPrice: number
}

export interface RemoveListingCommand {
  characterId: string
  revision: number
  listingId: string
}

export interface BuyListingCommand {
  characterId: string
  revision: number
  listingId: string
  quantity: number
}

async function assertCanUseMarket(
  client: PoolClient,
  character: StoredCharacter,
  characterId: string,
  revision: number,
) {
  if (character.id !== characterId || character.inventoryRevision !== revision)
    throw new InventoryError('INV-03')
  if (await activeCombat(client, character.id))
    throw new InventoryError('INV-13')
  if (await readRewards(client, character.id)) throw new MarketError('MKT-10')
  const position = await readPosition(client, character.id)
  if (position.locationId !== null) throw new MarketError('MKT-09')
}

export function executeCreateListing(
  pool: Pool,
  userId: string,
  command: CreateListingCommand,
) {
  const unitPrice = validateUnitPrice(command.unitPrice)
  return characterTransaction(pool, userId, async (client, character) => {
    await assertCanUseMarket(
      client,
      character,
      command.characterId,
      command.revision,
    )

    const entry = character.entries.find(({ id }) => id === command.entryId)
    if (!entry) throw new InventoryError('INV-02')
    if (entry.equippedSlot !== null || !isTradableItem(entry.itemId))
      throw new MarketError('MKT-03')

    const activeCount = await countSellerListings(client, character.id)
    if (activeCount >= maxActiveListings) throw new MarketError('MKT-04')

    const entries = removeItem(character.entries, entry, command.quantity)
    const listing = await insertListing(client, {
      id: randomUUID(),
      sellerCharacterId: character.id,
      itemId: entry.itemId,
      quantity: command.quantity,
      unitPrice,
    })

    await persistEntries(client, character.id, character.entries, entries)
    const updated = await updateCharacterInventory(
      client,
      character.id,
      character,
    )
    const updatedCharacter: StoredCharacter = { ...updated, entries }

    return {
      character: presentCharacter(updated, entries),
      listing: presentMarketListing(updatedCharacter, listing),
    }
  })
}

export function executeRemoveListing(
  pool: Pool,
  userId: string,
  command: RemoveListingCommand,
) {
  return characterTransaction(pool, userId, async (client, character) => {
    await assertCanUseMarket(
      client,
      character,
      command.characterId,
      command.revision,
    )

    const listing = await lockListing(client, command.listingId)
    if (!listing || listing.sellerCharacterId !== character.id)
      throw new MarketError('MKT-05')

    const entries = addItem(
      character.entries,
      listing.itemId,
      listing.quantity,
      randomUUID,
    )
    await deleteListing(client, listing.id)
    await persistEntries(client, character.id, character.entries, entries)
    const updated = await updateCharacterInventory(
      client,
      character.id,
      character,
    )

    return {
      character: presentCharacter(updated, entries),
    }
  })
}

export async function executeBuyListing(
  pool: Pool,
  buyerUserId: string,
  command: BuyListingCommand,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const sellerInfo = await readListingSellerUser(client, command.listingId)
    if (!sellerInfo) throw new MarketError('MKT-05')
    if (sellerInfo.sellerUserId === buyerUserId) throw new MarketError('MKT-07')

    await client.query(
      'SELECT id FROM users WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE',
      [[buyerUserId, sellerInfo.sellerUserId]],
    )

    const buyer = await readCharacter(client, buyerUserId)
    if (!buyer) throw new InventoryError('INV-03')
    await assertCanUseMarket(
      client,
      buyer,
      command.characterId,
      command.revision,
    )

    const listing = await lockListing(client, command.listingId)
    if (!listing) throw new MarketError('MKT-05')
    if (listing.sellerCharacterId === buyer.id) throw new MarketError('MKT-07')

    const seller = await readCharacter(client, sellerInfo.sellerUserId)
    if (!seller || seller.id !== listing.sellerCharacterId)
      throw new MarketError('MKT-05')

    if (command.quantity > listing.quantity) throw new MarketError('MKT-06')

    const totalPrice = calculateTotalPrice(command.quantity, listing.unitPrice)
    if (buyer.gold < totalPrice) throw new MarketError('MKT-08')
    if (seller.gold + totalPrice > maxPostgresInteger)
      throw new MarketError('MKT-09')

    const buyerEntries = addItem(
      buyer.entries,
      listing.itemId,
      command.quantity,
      randomUUID,
    )

    let remainingListing = null
    if (command.quantity === listing.quantity) {
      await deleteListing(client, listing.id)
    } else {
      remainingListing = await updateListingQuantity(
        client,
        listing.id,
        listing.quantity - command.quantity,
      )
    }

    await persistEntries(client, buyer.id, buyer.entries, buyerEntries)
    const updatedBuyer = await updateCharacterInventory(client, buyer.id, {
      ...buyer,
      gold: buyer.gold - totalPrice,
    })
    await updateCharacterInventory(client, seller.id, {
      ...seller,
      gold: seller.gold + totalPrice,
    })

    const buyerSnapshot: StoredCharacter = {
      ...updatedBuyer,
      entries: buyerEntries,
    }

    await client.query('COMMIT')
    return {
      character: presentCharacter(updatedBuyer, buyerEntries),
      acquired: describeAcquisition(listing.itemId, command.quantity),
      listing: remainingListing
        ? presentMarketListing(buyerSnapshot, remainingListing)
        : null,
    }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
