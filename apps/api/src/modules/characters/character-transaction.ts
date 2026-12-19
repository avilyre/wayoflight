import type { Pool, PoolClient } from 'pg'
import { lockCharacterAccount, readCharacter } from './character-store.js'
import { InventoryError } from '../inventory/inventory-engine.js'

export type StoredCharacter = NonNullable<
  Awaited<ReturnType<typeof readCharacter>>
>

export async function characterTransaction<T>(
  pool: Pool,
  userId: string,
  run: (client: PoolClient, character: StoredCharacter) => Promise<T>,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await lockCharacterAccount(client, userId)
    const character = await readCharacter(client, userId)
    if (!character) throw new InventoryError('INV-03')
    const result = await run(client, character)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
