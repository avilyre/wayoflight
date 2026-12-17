import type { gameImages } from '@/shared/lib/game-images'

export type CityImage = (typeof gameImages.city)[number]
export type InterfaceImage = (typeof gameImages.interface)[number]

export type LocationArtwork = {
  image: CityImage
  title: string
  description: string
  icon?: InterfaceImage
}

export const city = {
  name: 'Vila de Oakhaven',
  description:
    'Uma pequena vila cercada por florestas densas e colinas rochosas. Os moradores vivem com medo das criaturas que rondam os arredores.',
}

export const outdoorLocations: readonly LocationArtwork[] = [
  {
    image: 'garden',
    title: 'Jardim',
    description: 'Grama baixa e cheia de surpresas.',
    icon: 'search_grass',
  },
  {
    image: 'forest',
    title: 'Floresta',
    description: 'Densa floresta e misteriosa',
    icon: 'forest',
  },
  {
    image: 'mine',
    title: 'Mina',
    description: 'Um lugar escuro e perigoso.',
  },
  {
    image: 'ruins',
    title: 'Ruínas',
    description: 'Um lugar cheio de perigos',
  },
]

export const indoorLocations = {
  chat: {
    image: 'chat',
    title: 'Chat',
    description: 'Converse com outros aventureiros.',
    icon: 'chat',
  },
  market: {
    image: 'market',
    title: 'Mercado local',
    description: 'Compre e venda equipamentos.',
    icon: 'treasure',
  },
  missions: {
    image: 'missions',
    title: 'Missões',
    description: 'Aceite missões e receba recompensas.',
    icon: 'quest',
  },
  blacksmith: {
    image: 'blacksmith',
    title: 'Ferreiro',
    description: 'Evolua seus equipamentos.',
    icon: 'anvil',
  },
} satisfies Record<string, LocationArtwork>
