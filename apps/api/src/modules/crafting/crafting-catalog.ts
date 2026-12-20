interface CraftRecipe {
  id: string
  outputItemId: string
  requirements: readonly { itemId: string; quantity: number }[]
}

export const recipes = [
  {
    id: 'craft_fiber',
    outputItemId: 'mat_fiber',
    requirements: [{ itemId: 'mat_flax', quantity: 2 }],
  },
  {
    id: 'craft_cloth',
    outputItemId: 'mat_cloth',
    requirements: [{ itemId: 'mat_flax', quantity: 3 }],
  },
  {
    id: 'craft_rope',
    outputItemId: 'mat_rope',
    requirements: [{ itemId: 'mat_fiber', quantity: 2 }],
  },
  {
    id: 'craft_simple_sword',
    outputItemId: 'weapon_simple_sword',
    requirements: [
      { itemId: 'mat_wood', quantity: 2 },
      { itemId: 'mat_stone', quantity: 2 },
    ],
  },
  {
    id: 'craft_reinforced_sword',
    outputItemId: 'weapon_reinforced_sword',
    requirements: [
      { itemId: 'mat_wood_trunk', quantity: 2 },
      { itemId: 'mat_leather', quantity: 2 },
      { itemId: 'mat_stone', quantity: 3 },
    ],
  },
  {
    id: 'craft_iron_sword',
    outputItemId: 'weapon_iron_sword',
    requirements: [
      { itemId: 'mat_iron_ore', quantity: 6 },
      { itemId: 'mat_wood_trunk', quantity: 2 },
      { itemId: 'mat_leather', quantity: 1 },
    ],
  },
  {
    id: 'craft_steel_sword',
    outputItemId: 'weapon_steel_sword',
    requirements: [
      { itemId: 'mat_iron_ore', quantity: 10 },
      { itemId: 'mat_gold_ore', quantity: 2 },
      { itemId: 'mat_leather', quantity: 2 },
    ],
  },
  {
    id: 'craft_simple_bow',
    outputItemId: 'weapon_simple_bow',
    requirements: [
      { itemId: 'mat_wood', quantity: 3 },
      { itemId: 'mat_fur', quantity: 1 },
    ],
  },
  {
    id: 'craft_reinforced_bow',
    outputItemId: 'weapon_reinforced_bow',
    requirements: [
      { itemId: 'mat_wood_trunk', quantity: 2 },
      { itemId: 'mat_fur', quantity: 2 },
      { itemId: 'mat_rope', quantity: 1 },
    ],
  },
  {
    id: 'craft_compound_bow',
    outputItemId: 'weapon_compound_bow',
    requirements: [
      { itemId: 'mat_iron_ore', quantity: 5 },
      { itemId: 'mat_wood_trunk', quantity: 3 },
      { itemId: 'mat_fur', quantity: 2 },
      { itemId: 'mat_rope', quantity: 2 },
    ],
  },
  {
    id: 'craft_steel_bow',
    outputItemId: 'weapon_steel_bow',
    requirements: [
      { itemId: 'mat_iron_ore', quantity: 8 },
      { itemId: 'mat_gold_ore', quantity: 2 },
      { itemId: 'mat_fur', quantity: 3 },
      { itemId: 'mat_rope', quantity: 2 },
    ],
  },
  {
    id: 'craft_simple_armor',
    outputItemId: 'armor_simple',
    requirements: [{ itemId: 'mat_leather', quantity: 2 }],
  },
  {
    id: 'craft_reinforced_armor',
    outputItemId: 'armor_reinforced',
    requirements: [
      { itemId: 'mat_leather', quantity: 4 },
      { itemId: 'mat_fur', quantity: 2 },
      { itemId: 'mat_cloth', quantity: 1 },
    ],
  },
  {
    id: 'craft_iron_armor',
    outputItemId: 'armor_iron',
    requirements: [
      { itemId: 'mat_iron_ore', quantity: 8 },
      { itemId: 'mat_leather', quantity: 3 },
      { itemId: 'mat_cloth', quantity: 2 },
    ],
  },
  {
    id: 'craft_steel_armor',
    outputItemId: 'armor_steel',
    requirements: [
      { itemId: 'mat_iron_ore', quantity: 12 },
      { itemId: 'mat_gold_ore', quantity: 2 },
      { itemId: 'mat_leather', quantity: 4 },
      { itemId: 'mat_cloth', quantity: 3 },
    ],
  },
  {
    id: 'craft_simple_cloak',
    outputItemId: 'cloak_simple',
    requirements: [
      { itemId: 'mat_leaves', quantity: 5 },
      { itemId: 'mat_leather', quantity: 1 },
    ],
  },
  {
    id: 'craft_reinforced_cloak',
    outputItemId: 'cloak_reinforced',
    requirements: [
      { itemId: 'mat_leather', quantity: 3 },
      { itemId: 'mat_fur', quantity: 1 },
      { itemId: 'mat_cloth', quantity: 1 },
    ],
  },
  {
    id: 'craft_explorer_cloak',
    outputItemId: 'cloak_explorer',
    requirements: [
      { itemId: 'mat_fur', quantity: 4 },
      { itemId: 'mat_leather', quantity: 2 },
      { itemId: 'mat_cloth', quantity: 2 },
    ],
  },
  {
    id: 'craft_adventurer_cloak',
    outputItemId: 'cloak_adventurer',
    requirements: [
      { itemId: 'mat_fur', quantity: 6 },
      { itemId: 'mat_gold_ore', quantity: 1 },
      { itemId: 'mat_leather', quantity: 3 },
      { itemId: 'mat_cloth', quantity: 3 },
    ],
  },
  {
    id: 'craft_health_potion',
    outputItemId: 'cons_health_potion',
    requirements: [
      { itemId: 'mat_leaves', quantity: 3 },
      { itemId: 'mat_slime', quantity: 2 },
    ],
  },
  {
    id: 'craft_health_medium_potion',
    outputItemId: 'cons_health_medium_potion',
    requirements: [
      { itemId: 'mat_leaves', quantity: 4 },
      { itemId: 'mat_slime', quantity: 4 },
      { itemId: 'mat_water', quantity: 2 },
    ],
  },
  {
    id: 'craft_health_large_potion',
    outputItemId: 'cons_health_large_potion',
    requirements: [
      { itemId: 'mat_leaves', quantity: 6 },
      { itemId: 'mat_slime', quantity: 6 },
      { itemId: 'mat_water', quantity: 4 },
    ],
  },
] satisfies readonly CraftRecipe[]
export type Recipe = (typeof recipes)[number]
