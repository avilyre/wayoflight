import type { Family } from './mastery'

const interfaceImages = [
  'achievement_foundation_stones',
  'anvil',
  'arrow-left',
  'attack',
  'backpack',
  'battle',
  'cart',
  'cave_entrance',
  'chat',
  'chest',
  'coins',
  'craft-table',
  'door',
  'drink',
  'escape',
  'event-calendar',
  'flag',
  'forest',
  'mail',
  'masteries',
  'menu',
  'padlock',
  'quest',
  'search_grass',
  'settings',
  'star',
  'store',
  'thunder',
  'treasure',
  'trophy',
] as const

export const gameImages = {
  equipments: [
    'adventure_bow',
    'adventure_cloak',
    'adventure_sword',
    'compound_bow',
    'leather_armor',
    'long_sword',
    'master_cloak',
    'steel_armor',
    'steel_axe',
    'steel_spear',
    'steel_sword',
    'stone_axe',
    'stone_spear',
  ],
  materials: [
    'bone',
    'book',
    'cloth',
    'drop_slime',
    'drop_water',
    'flax',
    'fur',
    'gold_ore',
    'health_potion',
    'honey',
    'iron_ore',
    'leaf',
    'leather',
    'magic-book',
    'magic-stone',
    'plant-fiber',
    'rope',
    'scroll',
    'stone',
    'star',
    'white-flower',
    'wood_sticky',
    'wood_trunk',
  ],
  enemies: [
    'slime',
    'wolf',
    'bee',
    'bandit',
    'goblin',
    'skull',
    'king_slime',
    'king_wolf',
    'king_goblin',
    'king_skull',
  ],
  tools: ['axe', 'canteen', 'pickaxe'],
  skills: [
    'power_strike',
    'defensive_stance',
    'counterattack',
    'precise_shot',
    'double_shot',
    'piercing_arrow',
  ],
  interface: interfaceImages,
  city: [
    'entrance',
    'garden',
    'forest',
    'mine',
    'ruins',
    'forest_entrance',
    'forest_clearing',
    'forest_deep',
    'ruins_courtyard',
    'ruins_gallery',
    'ruins_chamber',
    'garden_meadow',
    'garden_pond',
    'garden_inner',
    'mine_entrance',
    'mine_deep',
    'chat',
    'market',
    'market_stall',
    'my_store',
    'missions',
    'blacksmith',
  ],
  characters: [
    'male-01/body',
    'male-01/body-sword',
    'male-01/body-bow',
    'male-01/portrait',
  ],
} as const

type GameImage = {
  [Category in keyof typeof gameImages]: [
    category: Category,
    name: (typeof gameImages)[Category][number],
  ]
}[keyof typeof gameImages]

export function getGameImage(...[category, name]: GameImage) {
  return `/assets/${category}/${name}.webp`
}

export function getCharacterImage(
  modelId: string,
  view: 'body' | 'portrait',
  weaponFamily?: Family,
) {
  const candidates =
    view === 'body' && weaponFamily
      ? [`${modelId}/body-${weaponFamily}`, `${modelId}/body`]
      : [`${modelId}/${view}`]
  for (const candidate of candidates) {
    const name = gameImages.characters.find((asset) => asset === candidate)
    if (name) return getGameImage('characters', name)
  }
}

export function getItemImage(key: string) {
  const [category, name, extra] = key.split('/')
  if (extra !== undefined || !name) return
  if (
    category !== 'equipments' &&
    category !== 'materials' &&
    category !== 'tools' &&
    category !== 'interface'
  )
    return
  if (gameImages[category].some((image) => image === name))
    return `/assets/${category}/${name}.webp`
}

export function resolveGameImage(key: string) {
  const [category, name, extra] = key.split('/')
  if (extra !== undefined || !name) return
  if (!category || !Object.hasOwn(gameImages, category)) return
  const images: readonly string[] =
    gameImages[category as keyof typeof gameImages]
  if (images.includes(name)) return `/assets/${category}/${name}.webp`
}
