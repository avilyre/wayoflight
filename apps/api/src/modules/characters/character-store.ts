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
}

const columns = `id, name, model_id AS "modelId", level, experience,
    strength::float8 AS strength, defense::float8 AS defense, speed::float8 AS speed,
    current_hp AS "currentHp", max_hp AS "maxHp", gold, created_at AS "createdAt"`

export async function currentCharacter(
  pool: Pool | PoolClient,
  userId: string,
) {
  const result = await pool.query<CharacterRow>(
    `SELECT ${columns} FROM characters WHERE user_id = $1`,
    [userId],
  )
  return result.rows[0] ? { ...result.rows[0], inventory: [] } : null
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
    const current = await currentCharacter(client, userId)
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
        VALUES ($1, $2, $3, 1, 0, $4, $5, $6, 100, 100, 0)
        RETURNING ${columns}`,
      [userId, name, modelId, strength, defense, speed],
    )
    const character = result.rows[0]
    if (!character) throw new Error('Character insert did not return a row')
    await client.query('COMMIT')
    return {
      outcome: 'created',
      character: { ...character, inventory: [] },
    } as const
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
