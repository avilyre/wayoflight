import { describe, expect, it } from 'vitest'
import { enemies } from '../enemies/enemy-catalog.js'
import { itemDefinition } from '../items/item-catalog.js'
import { chests, isChestId } from '../items/chest-catalog.js'
import { rollChest, rollVictory } from '../rewards/reward-roll.js'
import {
  afterTurn,
  damage,
  fleeChance,
  interval,
  remainingHp,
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

  it('treats exact and fractional lethal damage alike', () => {
    const strengths = [33, 33, ...Array<number>(8).fill(48)]
    const hp = strengths.reduce(
      (hp, strength) => remainingHp(hp, damage(strength, 30)),
      100,
    )
    expect(hp).toBe(0)
    expect(remainingHp(10, 10)).toBe(0)
    expect(remainingHp(10, 11)).toBe(0)
    expect(remainingHp(10, 9.75)).toBe(0.25)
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

  it('resolves every weighted interval for each chest', () => {
    for (const chestId of Object.keys(chests).filter(isChestId)) {
      expect(itemDefinition(chestId)).toMatchObject({
        opensChest: true,
        stackable: true,
      })
      let offset = 0
      for (const [itemId, weight] of chests[chestId].rewards) {
        expect(rollChest(chestId, () => offset)).toBe(itemId)
        expect(rollChest(chestId, () => offset + weight - 1)).toBe(itemId)
        expect(itemDefinition(itemId)).toBeDefined()
        offset += weight
      }
      expect(() => rollChest(chestId, () => offset)).toThrow(RangeError)
    }
    expect(itemDefinition('weapon_simple_bow')).toMatchObject({
      name: 'Arco Simples',
      type: 'weapon',
      stackable: false,
      image: 'equipments/adventure_bow',
      modifiers: { strength: 2, speed: 3 },
    })
  })

  it('rolls one chest per enemy at its configured chance', () => {
    const bossChests = new Map([
      ['enemy_king_slime', 'item_chest_rare'],
      ['enemy_king_wolf', 'item_chest_rare'],
      ['enemy_king_goblin', 'item_chest_super_rare'],
      ['enemy_king_skull', 'item_chest_ultra_rare'],
    ])
    for (const [enemyId, enemy] of Object.entries(enemies)) {
      const roll = (ticket: number) =>
        rollVictory(enemy, (max) => (max === 100 ? ticket : 0)).loot.filter(
          ({ itemId }) => isChestId(itemId),
        )
      const bossChest = bossChests.get(enemyId)
      if (bossChest) {
        expect(roll(99)).toEqual([{ itemId: bossChest, quantity: 1 }])
      } else {
        expect(roll(19)).toEqual([{ itemId: 'item_chest_common', quantity: 1 }])
        expect(roll(20)).toEqual([])
      }
    }
  })

  it('resolves every victory reward and excludes the Power Stone', () => {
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
