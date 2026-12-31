import type { PoolClient } from 'pg'
import type { enemies } from '../enemies/enemy-catalog.js'
import type { Family, SkillId } from '../masteries/mastery-catalog.js'
import type { Initiative } from './combat-engine.js'

export interface SkillState {
  family: Family | null
  level: number
  cooldowns: Partial<Record<SkillId, number>>
  protection?: 'defensive_stance' | 'counterattack'
  strengthened?: boolean
  marked?: boolean
}

export interface Battle {
  id: string
  locationId: string
  areaId?: string
  enemyId: keyof typeof enemies
  hp: number
  revision: number
  searchUntil: number
  initiative: Initiative
  mastery?: SkillState
  event?: {
    kind: 'attack' | 'hit' | 'fleeFailed' | 'consume' | 'skill'
    amount?: number
    skillId?: SkillId
    hits?: number[]
    strengthened?: boolean
    upgraded?: boolean
    protection?: 'defensive_stance' | 'counterattack'
  }
}

export async function activeCombat(client: PoolClient, characterId: string) {
  await client.query(
    'DELETE FROM character_combat WHERE character_id = $1 AND expires_at <= clock_timestamp()',
    [characterId],
  )
  return (
    await client.query<{ state: Battle; page_id: string }>(
      'SELECT state, page_id FROM character_combat WHERE character_id = $1',
      [characterId],
    )
  ).rows[0]
}

export function saveCombat(
  client: PoolClient,
  characterId: string,
  pageId: string,
  battle: Battle,
) {
  return client.query(
    `INSERT INTO character_combat (character_id, page_id, expires_at, state)
    VALUES ($1, $2, clock_timestamp() + interval '45 seconds', $3)
    ON CONFLICT (character_id) DO UPDATE SET page_id = EXCLUDED.page_id,
      expires_at = EXCLUDED.expires_at, state = EXCLUDED.state`,
    [characterId, pageId, battle],
  )
}

export function removeCombat(client: PoolClient, characterId: string) {
  return client.query('DELETE FROM character_combat WHERE character_id = $1', [
    characterId,
  ])
}
