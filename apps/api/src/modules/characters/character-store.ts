import { randomUUID } from 'node:crypto'
import { starterKit } from '../inventory/item-catalog.js'
import {
  addItem,
  applyInventoryAction,
  InventoryError,
  type Action,
  type Entry,
} from '../inventory/inventory-engine.js'
import {
  persistEntries,
  presentInventory,
} from '../inventory/inventory-store.js'
import type { Pool, PoolClient } from 'pg'

export const modelId = 'male-01'
export const initialAttributes = { strength: 30, defense: 30, speed: 30 }
export function isCharacterName(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 3 &&
    value.length <= 20 &&
    !/[^A-Za-z]/.test(value)
  )
}

interface CharacterRow {
  id: string
  name: string
  modelId: string
  level: number
  experience: number
  strength: number
  defense: number
  speed: number
  currentHp: number
  maxHp: number
  gold: number
  createdAt: Date
  inventoryRevision: number
}

const columns = `id, name, model_id AS "modelId", level, experience,
    strength::float8 AS strength, defense::float8 AS defense, speed::float8 AS speed,
    current_hp AS "currentHp", max_hp AS "maxHp", gold, created_at AS "createdAt", inventory_revision AS "inventoryRevision"`

function presentCharacter(character: CharacterRow, entries: Entry[]) {
  const { strength, defense, speed } = character
  return {
    ...character,
    ...presentInventory({ strength, defense, speed }, entries),
  }
}

async function readCharacter(pool: Pool | PoolClient, userId: string) {
  const result = await pool.query<CharacterRow & { entries: Entry[] }>(
    `SELECT ${columns},
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', id, 'itemId', item_id, 'quantity', quantity, 'equippedSlot', equipped_slot
        ) ORDER BY created_at, id)
        FROM character_items WHERE character_id = characters.id
      ), '[]'::jsonb) AS entries
      FROM characters WHERE user_id = $1`,
    [userId],
  )
  return result.rows[0]
}

export async function currentCharacter(
  pool: Pool | PoolClient,
  userId: string,
) {
  const row = await readCharacter(pool, userId)
  if (!row) return null
  const { entries, ...character } = row
  return presentCharacter(character, entries)
}

export interface InventoryCommand {
  characterId: string
  entryId: string
  revision: number
  quantity?: number
}

export async function updateInventory(
  pool: Pool,
  userId: string,
  action: Action,
  command: InventoryCommand,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [
      userId,
    ])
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
    const updated = await client.query<CharacterRow>(
      `UPDATE characters SET current_hp = $2, inventory_revision = inventory_revision + 1
       WHERE id = $1 RETURNING ${columns}`,
      [character.id, next.currentHp],
    )
    const response = presentCharacter(updated.rows[0]!, next.entries)
    await client.query('COMMIT')
    return response
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function createCharacter(
  pool: Pool,
  userId: string,
  name: string,
  replaceCharacterId: string | null,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [
      userId,
    ])
    const current = await readCharacter(client, userId)
    if ((current?.id ?? null) !== replaceCharacterId) {
      await client.query('ROLLBACK')
      return { outcome: 'stale' } as const
    }
    if (current) {
      await client.query('DELETE FROM characters WHERE user_id = $1', [userId])
    }
    const { strength, defense, speed } = initialAttributes
    const result = await client.query<CharacterRow>(
      `INSERT INTO characters
        (user_id, name, model_id, level, experience, strength, defense, speed, current_hp, max_hp, gold)
        VALUES ($1, $2, $3, 1, 0, $4, $5, $6, 5, 100, 0)
        RETURNING ${columns}`,
      [userId, name, modelId, strength, defense, speed],
    )
    const character = result.rows[0]
    if (!character) throw new Error('Character insert did not return a row')
    let entries: Entry[] = []
    if (
      process.env.NODE_ENV === 'development' ||
      process.env.NODE_ENV === 'test'
    ) {
      for (const [itemId, quantity] of starterKit)
        entries = addItem(entries, itemId, quantity, randomUUID)
      await persistEntries(client, character.id, [], entries)
    }
    const response = presentCharacter(character, entries)
    await client.query('COMMIT')
    return { outcome: 'created', character: response } as const
  } catch (error) {
    await client.query('ROLLBACK')
    if (
      typeof error === 'object' &&
      error !== null &&
      'constraint' in error &&
      error.constraint === 'characters_name_key'
    )
      return { outcome: 'name' } as const
    throw error
  } finally {
    client.release()
  }
}
