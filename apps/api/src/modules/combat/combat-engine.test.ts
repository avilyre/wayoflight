import { describe, expect, it } from 'vitest'
import { enemies } from '../enemies/enemy-catalog.js'
import { itemDefinition } from '../items/item-catalog.js'
import { chestPool, rollChest, rollVictory } from '../rewards/reward-roll.js'
import {
  afterTurn,
  damage,
  fleeChance,
  interval,
  schedule,
} from './combat-engine.js'

describe('combat balance', () => {
  it('preserves fractional damage and the legacy number of attacks', () => {
    expect(damage(30, 30)).toBeCloseTo(6.6666666667, 9)
    expect(damage(0, 30)).toBe(0.25)
    expect(
      Math.ceil(
        enemies.enemy_slime.stats.hp /
          damage(30, enemies.enemy_slime.stats.defense),
      ),
    ).toBe(4)
    expect(
      Math.ceil(
        enemies.enemy_wild_wolf.stats.hp /
          damage(30, enemies.enemy_wild_wolf.stats.defense),
      ),
    ).toBe(11)
    expect(fleeChance(100, 1)).toBe(85)
    expect(fleeChance(1, 100)).toBe(15)
  })

  it('retains the other actor’s charge and alternates equal-speed ties', () => {
    const speeds = { player: 30, enemy: 30 }
    const first = schedule({ player: 0, enemy: 0 }, speeds, 0, 'player')
    expect(first).toMatchObject({
      actor: 'player',
      readyAt: 3000,
      to: { player: 1, enemy: 1 },
    })
    const second = afterTurn(first, speeds, 5000)
    expect(second).toMatchObject({
      actor: 'enemy',
      readyAt: 5000,
      from: { player: 0, enemy: 1 },
    })
    expect(afterTurn(second, speeds, 5450)).toMatchObject({
      actor: 'enemy',
      readyAt: 8450,
    })
    expect(interval(45)).toBe(2500)
  })

  it('resolves every reward, retaining chest weights and excluding the Power Stone', () => {
    let offset = 0
    for (const [itemId, weight] of chestPool) {
      expect(rollChest(offset)).toBe(itemId)
      expect(rollChest(offset + weight - 1)).toBe(itemId)
      expect(itemDefinition(itemId)).toBeDefined()
      offset += weight
    }
    for (const enemy of Object.values(enemies)) {
      const result = rollVictory(enemy, () => 0)
      expect(result.gold).toBe(enemy.goldReward[0])
      expect(result.loot).toHaveLength(enemy.loot.length)
      for (const item of result.loot) {
        expect(item.itemId).not.toBe('mat_magic_stone')
        expect(itemDefinition(item.itemId)).toBeDefined()
      }
    }
    expect(itemDefinition('mat_magic_stone').name).toBe('Pedra do Poder')
  })
})
