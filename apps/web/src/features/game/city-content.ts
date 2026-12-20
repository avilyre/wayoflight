export type LocationArtwork = {
  image: string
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
    title: 'Mercado',
    description: 'Compre e venda equipamentos.',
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
    description: 'Construa equipamentos, materiais e consumíveis.',
    icon: 'interface/anvil',
  },
} satisfies Record<string, LocationArtwork>
