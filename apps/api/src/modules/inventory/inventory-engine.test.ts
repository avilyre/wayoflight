import { describe, expect, it } from 'vitest'
import {
  addItem,
  applyInventoryAction,
  backpack,
  effectiveAttributes,
  type Entry,
} from './inventory-engine.js'

const sword = 'weapon_simple_sword'
const potion = 'cons_health_potion'
const armor = 'armor_simple'
const base = { strength: 30, defense: 30, speed: 30 }
function ids() {
  let id = 0
  return () => String(++id)
}

describe('inventory rules', () => {
  it('merges a stack in a full bag, rejects overflow, and leaves the previous state intact', () => {
    const nextId = ids()
    const gear = addItem([], sword, 9, nextId)
    const full = addItem(gear, potion, 5, nextId)
    expect(new Set(gear.map(({ id }) => id)).size).toBe(9)
    const merged = addItem(full, potion, 2, nextId)
    expect(merged[9]).toMatchObject({ id: full[9]?.id, quantity: 7 })
    expect(full[9]?.quantity).toBe(5)
    expect(() => addItem(full, armor, 1, nextId)).toThrow('INV-08')
    for (const quantity of [0, -1, 1.5, Infinity])
      expect(() => addItem(full, potion, quantity, nextId)).toThrow('INV-01')
  })

  it('swaps a weapon with a full bag and reverses bonuses when space is available', () => {
    const nextId = ids()
    const initial = {
      entries: addItem([], sword, 10, nextId),
      currentHp: 5,
      maxHp: 100,
    }
    const equipped = applyInventoryAction(initial, 'equip', '1')
    const full = {
      ...equipped,
      entries: addItem(equipped.entries, armor, 1, nextId),
    }
    const swapped = applyInventoryAction(full, 'equip', '2')
    expect(backpack(swapped.entries)).toHaveLength(10)
    expect(swapped.entries[0]).toMatchObject({ id: '1', equippedSlot: null })
    expect(effectiveAttributes(base, swapped.entries)).toEqual({
      ...base,
      strength: 33,
    })
    expect(() => applyInventoryAction(swapped, 'unequip', '2')).toThrow(
      'INV-08',
    )
    expect(() => applyInventoryAction(swapped, 'discard', '2')).toThrow(
      'INV-07',
    )
    let result = applyInventoryAction(swapped, 'discard', '1')
    for (let cycle = 0; cycle < 4; cycle++) {
      result = applyInventoryAction(result, 'unequip', '2')
      expect(effectiveAttributes(base, result.entries)).toEqual(base)
      result = applyInventoryAction(result, 'equip', '2')
      expect(effectiveAttributes(base, result.entries).strength).toBe(33)
    }
    expect(initial.entries.every((entry) => entry.equippedSlot === null)).toBe(
      true,
    )
  })

  it('consumes a batch and caps the last unit at maximum HP', () => {
    const entries: Entry[] = addItem([], potion, 4, ids())
    const initial = { entries, currentHp: 5, maxHp: 100 }
    const first = applyInventoryAction(initial, 'use', '1', 2)
    expect(first.currentHp).toBe(65)
    expect(first.entries[0]?.quantity).toBe(2)
    const second = applyInventoryAction(first, 'use', '1', 2)
    expect(second.currentHp).toBe(100)
    expect(second.entries).toEqual([])
    expect(() =>
      applyInventoryAction({ ...initial, currentHp: 100 }, 'use', '1'),
    ).toThrow('INV-06')
    expect(() =>
      applyInventoryAction({ ...initial, currentHp: 95 }, 'use', '1', 2),
    ).toThrow('INV-10')
    expect(() => applyInventoryAction(initial, 'use', '1', 5)).toThrow('INV-04')
    expect(() => applyInventoryAction(initial, 'use', '1', 1.5)).toThrow(
      'INV-01',
    )
    expect(entries[0]?.quantity).toBe(4)
  })
})

it.each([
  [null, null, 30, 30, 30],
  [sword, null, 33, 30, 30],
  ['weapon_iron_axe', null, 40, 30, 26],
  [null, armor, 30, 33, 30],
  [null, 'armor_iron', 30, 38, 28],
  [sword, armor, 33, 33, 30],
  [sword, 'armor_iron', 33, 38, 28],
  ['weapon_iron_axe', armor, 40, 33, 26],
  ['weapon_iron_axe', 'armor_iron', 40, 38, 24],
] as const)(
  'combines weapon %s and armor %s without mutating base stats',
  (weapon, armorId, strength, defense, speed) => {
    const entries: Entry[] = []
    if (weapon)
      entries.push({
        id: 'weapon',
        itemId: weapon,
        quantity: 1,
        equippedSlot: 'weapon',
      })
    if (armorId)
      entries.push({
        id: 'armor',
        itemId: armorId,
        quantity: 1,
        equippedSlot: 'armor',
      })
    expect(effectiveAttributes(base, entries)).toEqual({
      strength,
      defense,
      speed,
    })
    expect(base).toEqual({ strength: 30, defense: 30, speed: 30 })
  },
)
