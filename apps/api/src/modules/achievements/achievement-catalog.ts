export const achievements = {
  foundation_stone: {
    name: 'Pedra Fundamental',
    image: 'interface/achievement_foundation_stones',
  },
} as const

export type AchievementId = keyof typeof achievements

export function isAchievementId(id: string): id is AchievementId {
  return Object.hasOwn(achievements, id)
}
