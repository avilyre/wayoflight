import {
  experienceForNextLevel,
  grantExperience,
  remainingExperience,
} from '../characters/character-progression.js'
import { itemDefinition } from '../items/item-catalog.js'
import type { Pool } from 'pg'
import { activeCombat } from '../combat/combat-store.js'
import {
  readCharacter,
  presentCharacter,
  lockCharacterAccount,
  updateCharacterInventory,
} from '../characters/character-store.js'
import {
  applyInventoryAction,
  InventoryError,
  type Action,
} from './inventory-engine.js'
import { persistEntries } from './inventory-store.js'
import type { InventoryCommand } from './inventory-request.js'

export async function updateInventory(
  pool: Pool,
  userId: string,
  action: Action,
  command: InventoryCommand,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await lockCharacterAccount(client, userId)
    const row = await readCharacter(client, userId)
    if (
      !row ||
      row.id !== command.characterId ||
      row.inventoryRevision !== command.revision
    )
      throw new InventoryError('INV-03')
    if (await activeCombat(client, row.id)) throw new InventoryError('INV-13')
    const { next, progression } = resolveInventory(
      row,
      action,
      command.entryId,
      command.quantity,
    )
    const { entries, ...character } = row
    await persistEntries(client, character.id, entries, next.entries)
    const updated = await updateCharacterInventory(
      client,
      character.id,
      progression,
    )
    const response = presentCharacter(updated, next.entries)
    await client.query('COMMIT')
    return response
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export function resolveInventory(
  row: NonNullable<Awaited<ReturnType<typeof readCharacter>>>,
  action: Action,
  entryId: string,
  quantity?: number,
) {
  const { entries, ...character } = row
  const next = applyInventoryAction(row, action, entryId, quantity)
  let progression = { ...character, currentHp: next.currentHp }
  if (action === 'use') {
    const entry = entries.find(({ id }) => id === entryId)!
    const item = itemDefinition(entry.itemId)
    if ('experiencePerUnit' in item) {
      if (experienceForNextLevel(character.level) === null)
        throw new InventoryError('INV-11')
      const units = quantity ?? 1
      if (
        units >
        Math.ceil(remainingExperience(character) / item.experiencePerUnit)
      )
        throw new InventoryError('INV-12')
      progression = {
        ...character,
        ...grantExperience(character, item.experiencePerUnit * units),
      }
    }
  }
  return { next, progression }
}
