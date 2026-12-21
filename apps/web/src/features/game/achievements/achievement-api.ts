import { characterRequest } from '@/shared/lib/character-request'

export const achievementSlots = [1, 2, 3] as const
export type AchievementSlot = (typeof achievementSlots)[number]

export interface Achievement {
  id: string
  name: string
  image: string
  description: string
  unlockedAt: string
  acknowledged: boolean
  equippedSlot: AchievementSlot | null
}

export interface AchievementState {
  characterId: string
  revision: number
  achievements: readonly Achievement[]
}

export type AchievementAction =
  | { action: 'equip'; achievementId: string; slot: AchievementSlot }
  | { action: 'remove'; achievementId: string }
  | { action: 'acknowledge'; achievementIds: string[] }

export function getAchievements(signal?: AbortSignal) {
  return characterRequest<AchievementState>(
    '/me/achievements',
    'ACH-04',
    signal,
  )
}

export function updateAchievements(
  { characterId, revision }: AchievementState,
  { action, ...payload }: AchievementAction,
) {
  return characterRequest<AchievementState>(
    `/me/achievements/${action}`,
    'ACH-04',
    undefined,
    {
      characterId,
      revision,
      ...payload,
    },
  )
}
