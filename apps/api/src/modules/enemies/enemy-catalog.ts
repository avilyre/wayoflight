import type { ChestId } from '../items/chest-catalog.js'

interface EnemyDefinition {
  name: string
  description: string
  image: string
  stats: { hp: number; strength: number; defense: number; speed: number }
  loot: readonly {
    itemId: string
    chance: number
    quantity: readonly [number, number]
  }[]
  goldReward: readonly [number, number]
  experienceReward: number
}

const commonChest = {
  itemId: 'item_chest_common' satisfies ChestId,
  chance: 20,
  quantity: [1, 1],
} as const

function bossChest(itemId: ChestId) {
  return { itemId, chance: 100, quantity: [1, 1] } as const
}

export const enemies = {
  enemy_slime: {
    name: 'Slime',
    description:
      'Uma criatura gelatinosa que se arrasta lentamente, deixando um rastro viscoso.',
    stats: { strength: 20, defense: 18, speed: 21, hp: 25 },
    loot: [
      { itemId: 'cons_health_medium_potion', chance: 15, quantity: [1, 1] },
      { itemId: 'mat_slime', chance: 70, quantity: [1, 2] },
      commonChest,
    ],
    goldReward: [2, 4],
    experienceReward: 4,
    image: 'enemies/slime',
  },
  enemy_wolf: {
    name: 'Lobo',
    description: 'Um lobo feroz com presas afiadas e garras cortantes.',
    stats: { strength: 26, defense: 23, speed: 34, hp: 45 },
    loot: [
      { itemId: 'mat_leather', chance: 25, quantity: [1, 1] },
      { itemId: 'mat_fur', chance: 40, quantity: [1, 2] },
      commonChest,
    ],
    goldReward: [4, 7],
    experienceReward: 6,
    image: 'enemies/wolf',
  },
  enemy_wild_wolf: {
    name: 'Lobo Selvagem',
    description:
      'Um lobo maior e mais agressivo, acostumado a caçar em áreas profundas da floresta.',
    stats: { strength: 33, defense: 27, speed: 39, hp: 70 },
    loot: [
      { itemId: 'mat_leather', chance: 30, quantity: [1, 2] },
      { itemId: 'mat_fur', chance: 50, quantity: [1, 3] },
      commonChest,
    ],
    goldReward: [7, 12],
    experienceReward: 8,
    image: 'enemies/wolf',
  },
  enemy_bee: {
    name: 'Abelha Selvagem',
    description:
      'Uma abelha enorme e agressiva que defende seu território com ferroadas dolorosas.',
    stats: { strength: 24, defense: 17, speed: 36, hp: 30 },
    loot: [{ itemId: 'cons_honey', chance: 60, quantity: [1, 2] }, commonChest],
    goldReward: [2, 5],
    experienceReward: 5,
    image: 'enemies/bee',
  },
  enemy_bandit: {
    name: 'Bandido',
    description: 'Um ladrão desesperado que ataca viajantes nas estradas.',
    stats: { strength: 36, defense: 29, speed: 32, hp: 90 },
    loot: [
      { itemId: 'weapon_reinforced_sword', chance: 10, quantity: [1, 1] },
      { itemId: 'cons_health_potion', chance: 35, quantity: [1, 1] },
      commonChest,
    ],
    goldReward: [12, 20],
    experienceReward: 10,
    image: 'enemies/bandit',
  },
  enemy_goblin: {
    name: 'Goblin',
    description:
      'Uma criatura verde e astuta que habita as minas abandonadas de Dunmore.',
    stats: { strength: 35, defense: 30, speed: 33, hp: 85 },
    loot: [
      { itemId: 'mat_iron_ore', chance: 35, quantity: [1, 3] },
      { itemId: 'cons_health_potion', chance: 15, quantity: [1, 1] },
      commonChest,
    ],
    goldReward: [5, 10],
    experienceReward: 9,
    image: 'enemies/goblin',
  },
  enemy_skeleton: {
    name: 'Esqueleto',
    description:
      'Os ossos de um guerreiro antigo reanimados por magia sombria nas ruínas.',
    stats: { strength: 38, defense: 36, speed: 26, hp: 100 },
    loot: [
      { itemId: 'mat_bone', chance: 40, quantity: [1, 3] },
      { itemId: 'weapon_iron_sword', chance: 10, quantity: [1, 1] },
      commonChest,
    ],
    goldReward: [8, 14],
    experienceReward: 11,
    image: 'enemies/skull',
  },
  enemy_king_slime: {
    name: 'Rei Slime',
    description: 'Uma massa gelatinosa colossal que pulsa com energia sombria.',
    stats: { strength: 35, defense: 30, speed: 24, hp: 160 },
    loot: [
      { itemId: 'cons_health_potion', chance: 40, quantity: [1, 2] },
      { itemId: 'mat_slime', chance: 70, quantity: [2, 4] },
      bossChest('item_chest_rare'),
    ],
    goldReward: [20, 35],
    experienceReward: 22,
    image: 'enemies/king_slime',
  },
  enemy_king_wolf: {
    name: 'Rei Lobo',
    description:
      'Um lobo gigante de pelagem prateada e olhos vermelhos como fogo.',
    stats: { strength: 40, defense: 32, speed: 39, hp: 185 },
    loot: [
      { itemId: 'mat_leather', chance: 45, quantity: [1, 2] },
      { itemId: 'mat_fur', chance: 60, quantity: [2, 4] },
      bossChest('item_chest_rare'),
    ],
    goldReward: [25, 40],
    experienceReward: 28,
    image: 'enemies/king_wolf',
  },
  enemy_king_goblin: {
    name: 'Rei Goblin',
    description: 'Um goblin enorme adornado com ouro e ossos de suas vítimas.',
    stats: { strength: 43, defense: 36, speed: 38, hp: 210 },
    loot: [
      { itemId: 'mat_iron_ore', chance: 55, quantity: [2, 4] },
      { itemId: 'cons_health_medium_potion', chance: 35, quantity: [1, 2] },
      bossChest('item_chest_super_rare'),
    ],
    goldReward: [25, 45],
    experienceReward: 34,
    image: 'enemies/king_goblin',
  },
  enemy_king_skull: {
    name: 'Rei Esqueleto',
    description: 'Os ossos de um antigo guerreiro, animados por magia negra.',
    stats: { strength: 48, defense: 43, speed: 32, hp: 250 },
    loot: [
      { itemId: 'mat_bone', chance: 55, quantity: [2, 4] },
      { itemId: 'weapon_steel_sword', chance: 15, quantity: [1, 1] },
      bossChest('item_chest_ultra_rare'),
    ],
    goldReward: [30, 50],
    experienceReward: 40,
    image: 'enemies/king_skull',
  },
} as const satisfies Record<string, EnemyDefinition>
