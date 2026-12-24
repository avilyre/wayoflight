import type { PoolClient } from 'pg'
import type { Family } from './mastery-catalog.js'

export async function saveMasteryXp(
  client: PoolClient,
  characterId: string,
  family: Family,
  totalXp: number,
) {
  await client.query(
    `INSERT INTO character_masteries (character_id, family, xp) VALUES ($1, $2, $3)
     ON CONFLICT (character_id, family) DO UPDATE SET xp = EXCLUDED.xp`,
    [characterId, family, totalXp],
  )
}
