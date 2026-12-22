export const achievements = {
  foundation_stone: {
    name: 'Pedra Fundamental',
    image: 'interface/achievement_foundation_stones',
    description:
      'Você esteve presente quando as primeiras pedras deste mundo foram assentadas. Seu nome faz parte da nossa história.',
  },
} as const

export type AchievementId = keyof typeof achievements

export function isAchievementId(id: string): id is AchievementId {
  return Object.hasOwn(achievements, id)
}
