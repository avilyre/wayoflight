import { expect, it } from 'vitest'
import { itemDefinition } from './item-catalog.js'

it.each([
  ['cons_health_potion', 'Poção P', 30],
  ['cons_health_medium_potion', 'Poção M', 60],
  ['cons_health_large_potion', 'Poção G', 110],
])('exposes the size and healing of %s', (id, name, healing) => {
  expect(itemDefinition(id)).toMatchObject({ name, healing })
})

it('uses a short description for Poção G', () => {
  expect(itemDefinition('cons_health_large_potion')?.description).toBe(
    'Recupera até 110 HP.',
  )
})

it.each([
  'weapon_reinforced_sword',
  'weapon_iron_sword',
  'weapon_steel_sword',
  'weapon_compound_bow',
  'armor_reinforced',
  'cloak_explorer',
  'armor_steel',
])('provides a descriptive summary for %s', (id) => {
  const item = itemDefinition(id)
  expect(item.description).not.toBe(`${item.name}.`)
  expect(item.description.length).toBeGreaterThan(item.name.length)
})
