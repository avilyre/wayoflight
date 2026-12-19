type ChestDefinition = {
  name: string
  rewards: readonly (readonly [itemId: string, weight: number])[]
}

export const chests = {
  item_chest_common: {
    name: 'Baú Comum',
    rewards: [
      ['cons_health_potion', 4],
      ['cons_honey', 3],
      ['weapon_simple_sword', 3],
      ['armor_simple', 3],
      ['weapon_simple_bow', 3],
    ],
  },
  item_chest_rare: {
    name: 'Baú Raro',
    rewards: [
      ['weapon_iron_sword', 1],
      ['armor_reinforced', 1],
    ],
  },
  item_chest_super_rare: {
    name: 'Baú Super Raro',
    rewards: [
      ['weapon_compound_bow', 1],
      ['cloak_explorer', 1],
    ],
  },
  item_chest_ultra_rare: {
    name: 'Baú Ultra Raro',
    rewards: [
      ['weapon_steel_sword', 1],
      ['armor_steel', 1],
    ],
  },
} as const satisfies Record<string, ChestDefinition>

export type ChestId = keyof typeof chests

export function isChestId(itemId: string): itemId is ChestId {
  return Object.hasOwn(chests, itemId)
}
