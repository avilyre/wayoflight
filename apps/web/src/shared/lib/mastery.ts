export const families = ['sword', 'bow'] as const
export type Family = (typeof families)[number]

export function isFamily(value: string): value is Family {
  return (families as readonly string[]).includes(value)
}

export type SkillId =
  | 'power_strike'
  | 'defensive_stance'
  | 'counterattack'
  | 'precise_shot'
  | 'double_shot'
  | 'piercing_arrow'

export interface Skill {
  id: SkillId
  level: number
  cooldown: number
  upgrade?: number
}

export interface Mastery {
  family: Family
  xp: number
  level: number
  nextXp: number | null
  skills: Skill[]
}

export interface MasteryReward {
  family: Family
  xp: number
  previousXp: number
  totalXp: number
  previousLevel: number
  level: number
  nextXp: number | null
  unlocked: SkillId[]
  upgraded: SkillId[]
}
