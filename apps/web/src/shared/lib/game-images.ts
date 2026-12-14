const interfaceImages = [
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
  'menu',
  'padlock',
  'quest',
  'search_grass',
  'settings',
  'star',
  'thunder',
  'treasure',
  'trophy',
] as const

export const gameImages = {
  interface: interfaceImages,
  characters: ['male-01/body', 'male-01/portrait'],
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

export function getCharacterImage(modelId: string, view: 'body' | 'portrait') {
  const name = gameImages.characters.find(
    (asset) => asset === `${modelId}/${view}`,
  )
  return name && getGameImage('characters', name)
}
