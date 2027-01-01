export type LocationArtwork = {
  image: string
  sceneImage?: string
  storeSceneImage?: string
  title: string
  description: string
  icon?: string
}

export const city = {
  name: 'Vila de Oakhaven',
  description:
    'Uma pequena vila cercada por florestas densas e colinas rochosas. Os moradores vivem com medo das criaturas que rondam os arredores.',
}

export const indoorLocations = {
  chat: {
    image: 'city/chat',
    title: 'Chat',
    description: 'Converse com outros aventureiros.',
    icon: 'interface/chat',
  },
  market: {
    image: 'city/market',
    sceneImage: 'city/market_stall',
    storeSceneImage: 'city/my_store',
    title: 'Mercado',
    description: 'Compre e venda itens com outros aventureiros.',
    icon: 'interface/treasure',
  },
  missions: {
    image: 'city/missions',
    title: 'Missões',
    description: 'Aceite missões e receba recompensas.',
    icon: 'interface/quest',
  },
  blacksmith: {
    image: 'city/blacksmith',
    title: 'Ferreiro',
    description: 'Evolua seus equipamentos.',
    icon: 'interface/anvil',
  },
} satisfies Record<string, LocationArtwork>
