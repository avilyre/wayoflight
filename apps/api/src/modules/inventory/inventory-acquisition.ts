import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import {
  presentCharacter,
  readCharacter,
  updateCharacterInventory,
} from '../characters/character-store.js'
import { itemDefinition } from '../items/item-catalog.js'
import { addItem } from './inventory-engine.js'
import { persistEntries } from './inventory-store.js'

export function describeAcquisition(itemId: string, quantity: number) {
  const { name, image, stackable } = itemDefinition(itemId)
  return { itemId, name, image, stackable, quantity }
}

/** Call inside the source operation's transaction with the account locked. */
export async function acquireInventoryItem(
  client: PoolClient,
  character: NonNullable<Awaited<ReturnType<typeof readCharacter>>>,
  itemId: string,
  quantity: number,
) {
  const entries = addItem(character.entries, itemId, quantity, randomUUID)
  await persistEntries(client, character.id, character.entries, entries)
  const updated = await updateCharacterInventory(
    client,
    character.id,
    character,
  )
  return {
    character: presentCharacter(updated, entries),
    acquired: describeAcquisition(itemId, quantity),
  }
}
