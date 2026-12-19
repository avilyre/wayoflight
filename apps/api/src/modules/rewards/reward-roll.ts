import { randomInt } from 'node:crypto'
import type { enemies } from '../enemies/enemy-catalog.js'

export const chestPool = [
  ['weapon_simple_sword', 3],
  ['weapon_iron_sword', 2],
  ['weapon_compound_bow', 2],
  ['weapon_steel_sword', 1],
  ['armor_simple', 3],
  ['armor_reinforced', 2],
  ['cloak_explorer', 2],
  ['armor_steel', 1],
  ['cons_health_potion', 4],
  ['cons_honey', 3],
] as const

export function rollChest(
  roll = randomInt(chestPool.reduce((sum, [, weight]) => sum + weight, 0)),
) {
  for (const [itemId, weight] of chestPool) {
    if (roll < weight) return itemId
    roll -= weight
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
