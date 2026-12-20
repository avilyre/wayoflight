import { randomInt } from 'node:crypto'
import type { enemies } from '../enemies/enemy-catalog.js'

import { chests, type ChestId } from '../items/chest-catalog.js'

export function rollChest(chestId: ChestId, roll = randomInt) {
  const rewards = chests[chestId].rewards
  let ticket = roll(rewards.reduce((sum, [, weight]) => sum + weight, 0))
  for (const [itemId, weight] of rewards) {
    if (ticket < weight) return itemId
    ticket -= weight
  }
  throw new RangeError('Invalid chest roll')
}

export function rollVictory(
  enemy: (typeof enemies)[keyof typeof enemies],
  roll = randomInt,
) {
  const [min, max] = enemy.goldReward
  return {
    gold: min + roll(max - min + 1),
    experience: enemy.experienceReward,
    loot: enemy.loot.flatMap(({ itemId, chance, quantity: [low, high] }) =>
      roll(100) < chance
        ? [{ itemId, quantity: low + roll(high - low + 1) }]
        : [],
    ),
  }
}
