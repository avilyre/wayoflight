import type { Pool, PoolClient } from 'pg'

const foundation = {
  id: 'foundation_stone',
  name: 'Pedra Fundamental',
  image: 'interface/achievement_foundation_stones',
}
const catalog = new Map([[foundation.id, foundation]])

export async function grantFoundationAchievement(
  client: PoolClient,
  userId: string,
) {
  await client.query(
    `INSERT INTO user_achievements (user_id, achievement_id)
     VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [userId, foundation.id],
  )
}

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
         FROM user_achievements a
         LEFT JOIN character_achievement_slots s
           ON s.character_id = c.id AND s.achievement_id = a.achievement_id
         WHERE a.user_id = c.user_id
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
      const definition = catalog.get(unlock.id)
      return definition ? [{ ...unlock, ...definition }] : []
    }),
  }
}
