import type { Pool } from 'pg'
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
    const { entries, ...character } = row
    const next = applyInventoryAction(
      row,
      action,
      command.entryId,
      command.quantity,
    )
    await persistEntries(client, character.id, entries, next.entries)
    const updated = await updateCharacterInventory(
      client,
      character.id,
      next.currentHp,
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
