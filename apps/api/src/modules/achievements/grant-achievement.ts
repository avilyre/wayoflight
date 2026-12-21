import type { PoolClient } from 'pg'
import { isAchievementId, type AchievementId } from './achievement-catalog.js'

/** Use the gameplay transaction and publish the returned revision after commit. */
export async function grantAchievement(
  client: PoolClient,
  characterId: string,
  achievementId: AchievementId,
) {
  if (!isAchievementId(achievementId))
    throw new Error(`Unknown achievement: ${achievementId}`)

  // Serialize grants and equipment changes before touching the dependent rows.
  const character = await client.query(
    'SELECT id FROM characters WHERE id = $1 FOR NO KEY UPDATE',
    [characterId],
  )
  if (!character.rowCount)
    throw new Error('Cannot grant achievement to a missing character')

  const { rows } = await client.query<{ revision: number }>(
    `WITH granted AS (
       INSERT INTO character_achievements (character_id, achievement_id)
       VALUES ($1, $2)
       ON CONFLICT (character_id, achievement_id) DO NOTHING
       RETURNING character_id
     )
     UPDATE characters
     SET achievements_revision = achievements_revision + 1
     FROM granted
     WHERE characters.id = granted.character_id
     RETURNING achievements_revision AS revision`,
    [characterId, achievementId],
  )
  return rows[0]?.revision ?? null
}
