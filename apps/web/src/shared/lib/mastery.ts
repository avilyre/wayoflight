export type Family = 'sword' | 'bow'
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
  hasNew: boolean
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
