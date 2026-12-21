import type { Pool, PoolClient } from 'pg'

import { achievements, isAchievementId } from './achievement-catalog.js'

type Unlock = {
  id: string
  unlockedAt: string
  acknowledged: boolean
  equippedSlot: number | null
}

export async function readAchievements(
  database: Pool | PoolClient,
  userId: string,
) {
  const { rows } = await database.query<{
    characterId: string
    revision: number
    unlocks: Unlock[]
  }>(
    `SELECT c.id AS "characterId", c.achievements_revision AS revision,
       COALESCE((
         SELECT jsonb_agg(jsonb_build_object(
           'id', a.achievement_id, 'unlockedAt', a.unlocked_at,
           'acknowledged', a.acknowledged_at IS NOT NULL, 'equippedSlot', s.slot
         ) ORDER BY a.unlocked_at DESC, a.achievement_id)
         FROM character_achievements a
         LEFT JOIN character_achievement_slots s
           ON s.character_id = c.id AND s.achievement_id = a.achievement_id
         WHERE a.character_id = c.id
       ), '[]'::jsonb) AS unlocks
     FROM characters c WHERE c.user_id = $1`,
    [userId],
  )
  const row = rows[0]
  if (!row) return null
  const { unlocks, ...state } = row
  return {
    ...state,
    achievements: unlocks.flatMap((unlock) => {
      const definition = isAchievementId(unlock.id)
        ? achievements[unlock.id]
        : undefined
      return definition ? [{ ...unlock, ...definition }] : []
    }),
  }
}
