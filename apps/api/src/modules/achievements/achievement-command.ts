import type { Pool } from 'pg'
import { lockCharacterAccount } from '../characters/character-store.js'
import { readAchievements } from './achievement-store.js'

export type AchievementCommand = {
  characterId: string
  revision: number
} & (
  | { action: 'equip'; achievementId: string; slot: number }
  | { action: 'remove'; achievementId: string }
  | { action: 'acknowledge'; achievementIds: string[] }
)

export async function executeAchievement(
  pool: Pool,
  userId: string,
  command: AchievementCommand,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await lockCharacterAccount(client, userId)
    const state = await readAchievements(client, userId)
    if (
      state?.characterId !== command.characterId ||
      state.revision !== command.revision
    ) {
      await client.query('ROLLBACK')
      return 'stale'
    }

    const ids =
      command.action === 'acknowledge'
        ? command.achievementIds
        : [command.achievementId]
    const selected = state.achievements.filter(({ id }) => ids.includes(id))
    if (selected.length !== ids.length) {
      await client.query('ROLLBACK')
      return 'unavailable'
    }

    const [achievement] = selected
    if (command.action === 'equip' && achievement?.equippedSlot === null) {
      await client.query(
        `INSERT INTO character_achievement_slots (character_id, user_id, slot, achievement_id)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (character_id, slot) DO UPDATE SET achievement_id = EXCLUDED.achievement_id`,
        [state.characterId, userId, command.slot, command.achievementId],
      )
    }
    if (command.action === 'remove') {
      await client.query(
        'DELETE FROM character_achievement_slots WHERE character_id = $1 AND achievement_id = $2',
        [state.characterId, command.achievementId],
      )
    } else {
      await client.query(
        `UPDATE user_achievements SET acknowledged_at = now()
         WHERE user_id = $1 AND achievement_id = ANY($2::text[]) AND acknowledged_at IS NULL`,
        [userId, ids],
      )
    }
    await client.query(
      'UPDATE characters SET achievements_revision = achievements_revision + 1 WHERE id = $1',
      [state.characterId],
    )
    const updated = await readAchievements(client, userId)
    await client.query('COMMIT')
    return updated
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
