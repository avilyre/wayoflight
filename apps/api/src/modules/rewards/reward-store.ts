import type { MasteryReward } from '../masteries/mastery-catalog.js'
import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import { describeAcquisition } from '../inventory/inventory-acquisition.js'

export interface RewardBundle {
  id: string
  source: 'combat' | 'chest'
  mastery?: MasteryReward
  gold: number
  experience: number
  items: (ReturnType<typeof describeAcquisition> & {
    id: string
    claimed: boolean
  })[]
}

export async function readRewards(client: PoolClient, characterId: string) {
  return (
    (
      await client.query<{ bundle: RewardBundle }>(
        'SELECT bundle FROM character_rewards WHERE character_id = $1',
        [characterId],
      )
    ).rows[0]?.bundle ?? null
  )
}

export function saveRewards(
  client: PoolClient,
  characterId: string,
  bundle: RewardBundle,
) {
  return client.query(
    `INSERT INTO character_rewards (character_id, bundle) VALUES ($1, $2)
     ON CONFLICT (character_id) DO UPDATE SET bundle = EXCLUDED.bundle`,
    [characterId, bundle],
  )
}

export function rewardItem(itemId: string, quantity: number) {
  return {
    ...describeAcquisition(itemId, quantity),
    id: randomUUID(),
    claimed: false,
  }
}
