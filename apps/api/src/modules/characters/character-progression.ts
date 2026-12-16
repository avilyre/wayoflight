import { characterBalance as balance } from './character-balance.js'
import type { Attributes } from './character-stats.js'

export interface Progression extends Attributes {
  level: number
  experience: number
  currentHp: number
  maxHp: number
}

export function baseStatsForLevel(level: number) {
  const gained = level - 1
  return {
    strength: balance.initial.strength + gained * balance.perLevel.strength,
    defense: balance.initial.defense + gained * balance.perLevel.defense,
    speed: balance.initial.speed,
    maxHp: balance.initial.maxHp + gained * balance.perLevel.maxHp,
  }
}

export function experienceForNextLevel(level: number) {
  return level >= balance.levelCap ? null : level * balance.experiencePerLevel
}

function accumulatedExperience(level: number) {
  return (balance.experiencePerLevel * (level - 1) * level) / 2
}

export function remainingExperience({
  level,
  experience,
}: Pick<Progression, 'level' | 'experience'>) {
  return Math.max(
    0,
    accumulatedExperience(balance.levelCap) -
      accumulatedExperience(level) -
      experience,
  )
}

export function grantExperience(
  state: Progression,
  amount: number,
): Progression {
  if (!Number.isSafeInteger(amount) || amount < 1)
    throw new RangeError('Experience must be a positive safe integer')
  if (state.level >= balance.levelCap) return state
  let level = state.level
  let experience =
    state.experience + Math.min(amount, remainingExperience(state))
  while (
    level < balance.levelCap &&
    experience >= level * balance.experiencePerLevel
  ) {
    experience -= level * balance.experiencePerLevel
    level++
  }
  if (level === state.level) return { ...state, experience }
  const stats = baseStatsForLevel(level)
  return {
    level,
    experience: level === balance.levelCap ? 0 : experience,
    ...stats,
    currentHp: Math.min(
      stats.maxHp,
      state.currentHp + (level - state.level) * balance.perLevel.maxHp,
    ),
  }
}
