export const families = ['sword', 'bow'] as const
export type Family = (typeof families)[number]

export const thresholds = [0, 3, 6, 10, 15, 21, 28, 36, 45, 55] as const
export const masteryCap = Math.max(...thresholds)

export const skills = {
  power_strike: { family: 'sword', level: 1, cooldown: 2, upgrade: 3 },
  defensive_stance: { family: 'sword', level: 5, cooldown: 3, upgrade: 7 },
  counterattack: { family: 'sword', level: 10, cooldown: 3 },
  precise_shot: { family: 'bow', level: 1, cooldown: 2, upgrade: 3 },
  double_shot: { family: 'bow', level: 5, cooldown: 3, upgrade: 7 },
  piercing_arrow: { family: 'bow', level: 10, cooldown: 3 },
} as const satisfies Record<
  string,
  {
    family: Family
    level: number
    cooldown: number
    upgrade?: number
  }
>

export type SkillId = keyof typeof skills
export const skillIds = Object.keys(skills) as SkillId[]
export const masteryLevel = (xp: number) =>
  thresholds.filter((threshold) => xp >= threshold).length

export function familySkills(family: Family) {
  return skillIds.flatMap((id) => {
    const skill = skills[id]
    return skill.family === family ? [{ id, ...skill }] : []
  })
}

export function presentMastery(family: Family, xp = 0) {
  const level = masteryLevel(xp)
  return {
    family,
    xp,
    level,
    nextXp: thresholds[level] ?? null,
    skills: familySkills(family),
  }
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

export function masteryVictory(
  family: Family,
  previousXp: number,
  enemyXp: number,
): MasteryReward {
  const totalXp = Math.min(
    masteryCap,
    previousXp + Math.max(1, Math.ceil(enemyXp / 2)),
  )
  const previousLevel = masteryLevel(previousXp)
  const mastery = presentMastery(family, totalXp)
  const crossed = (level: number) =>
    previousLevel < level && level <= mastery.level
  return {
    family,
    xp: totalXp - previousXp,
    previousXp,
    totalXp,
    previousLevel,
    level: mastery.level,
    nextXp: mastery.nextXp,
    unlocked: mastery.skills
      .filter((skill) => crossed(skill.level))
      .map((skill) => skill.id),
    upgraded: mastery.skills
      .filter((skill) => 'upgrade' in skill && crossed(skill.upgrade))
      .map((skill) => skill.id),
  }
}
