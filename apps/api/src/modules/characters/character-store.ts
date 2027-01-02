import {
  families,
  presentMastery,
  type Family,
} from '../masteries/mastery-catalog.js'
import { grantAchievement } from '../achievements/grant-achievement.js'
import { sendCharacterMail } from '../mail/mail-store.js'
import { welcomeMail } from '../mail/welcome-mail.js'
import {
  baseStatsForLevel,
  experienceForNextLevel,
  remainingExperience,
  type Progression,
} from './character-progression.js'
import { randomUUID } from 'node:crypto'
import { starterKit } from './starter-kit.js'
import { addItem, type Entry } from '../inventory/inventory-engine.js'
import { persistEntries } from '../inventory/inventory-store.js'
import { presentInventory } from '../inventory/inventory-presenter.js'
import type { Pool, PoolClient } from 'pg'

export const modelId = 'male-01'
const { maxHp: initialMaxHp, ...initialAttributes } = baseStatsForLevel(1)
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
  masteryXp?: Partial<Record<Family, number>>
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
  achievementsRevision: number
  inventoryRevision: number
}

const columns = `id, name, model_id AS "modelId", level, experience,
    strength::float8 AS strength, defense::float8 AS defense, speed::float8 AS speed,
    current_hp AS "currentHp", max_hp AS "maxHp", gold, created_at AS "createdAt", inventory_revision AS "inventoryRevision",
    achievements_revision AS "achievementsRevision",
    (SELECT jsonb_object_agg(family, xp)
      FROM character_masteries WHERE character_id = characters.id) AS "masteryXp"`

export function presentCharacter(
  row: CharacterRow & { entries?: Entry[] },
  entries: Entry[],
) {
  const character = { ...row }
  delete character.entries
  const { strength, defense, speed, masteryXp, ...details } = character
  return {
    ...details,
    masteries: families.map((family) =>
      presentMastery(family, masteryXp?.[family]),
    ),
    experienceForNextLevel: experienceForNextLevel(character.level),
    ...presentInventory(
      { strength, defense, speed },
      entries,
      remainingExperience(character),
    ),
  }
}

export async function readCharacter(pool: Pool | PoolClient, userId: string) {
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

export async function updateCharacterInventory(
  client: PoolClient,
  id: string,
  state: Progression & { gold?: number },
) {
  const updated = await client.query<CharacterRow>(
    `UPDATE characters SET current_hp = $2, inventory_revision = inventory_revision + 1,
       level = $3, experience = $4, max_hp = $5, strength = $6, defense = $7, speed = $8, gold = coalesce($9, gold)
     WHERE id = $1 RETURNING ${columns}`,
    [
      id,
      state.currentHp,
      state.level,
      state.experience,
      state.maxHp,
      state.strength,
      state.defense,
      state.speed,
      state.gold,
    ],
  )
  return updated.rows[0]!
}

export async function lockCharacterAccount(client: PoolClient, userId: string) {
  await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])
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
    await lockCharacterAccount(client, userId)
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
        VALUES ($1, $2, $3, 1, 0, $4, $5, $6, $7, $8, 0)
        RETURNING ${columns}`,
      [
        userId,
        name,
        modelId,
        strength,
        defense,
        speed,
        initialMaxHp,
        initialMaxHp,
      ],
    )
    const character = result.rows[0]
    if (!character) throw new Error('Character insert did not return a row')
    let entries: Entry[] = []
    for (const [itemId, quantity] of starterKit)
      entries = addItem(entries, itemId, quantity, randomUUID)
    await persistEntries(client, character.id, [], entries)
    const revision = await grantAchievement(
      client,
      character.id,
      'foundation_stone',
    )
    if (revision !== null) character.achievementsRevision = revision
    await sendCharacterMail(client, character.id, welcomeMail)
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
