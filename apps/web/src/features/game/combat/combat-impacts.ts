import type { Family, SkillId } from '@/shared/lib/mastery'
import type { BattleEvent } from './combat-api'

type Pattern =
  | 'ripple'
  | 'slash'
  | 'point'
  | 'double-ring'
  | 'heavy-slash'
  | 'shield'
  | 'counter-ready'
  | 'focus'
  | 'pierce'
  | 'claws'
  | 'cross'

const offensiveSkills = {
  power_strike: 'heavy-slash',
  precise_shot: 'focus',
  double_shot: 'point',
  piercing_arrow: 'pierce',
} as const satisfies Partial<Record<SkillId, Pattern>>

const enemyPatterns: Record<string, Pattern> = {
  slime: 'ripple',
  wolf: 'claws',
  wild_wolf: 'claws',
  bee: 'point',
  bandit: 'slash',
  goblin: 'cross',
  skeleton: 'ripple',
  skull: 'ripple',
}

export const impactLifetime = 800
export const hitInterval = 160

export interface CombatImpact {
  target: 'enemy' | 'player' | 'initiative'
  pattern: Pattern
  amount?: number
  delay: number
  offset?: number
  intense?: boolean
}

export interface ImpactBatch {
  id: string
  impacts: CombatImpact[]
}

export function impactDuration(impacts: CombatImpact[]) {
  if (!impacts.length) return 0
  return impactLifetime + Math.max(...impacts.map(({ delay }) => delay))
}

export function combatImpacts(
  event: BattleEvent | undefined,
  family?: Family | null,
  enemyId = '',
): CombatImpact[] {
  if (!event) return []

  if (event.kind === 'hit') {
    const creature = enemyId.replace(/^enemy_/, '')
    const boss = creature.startsWith('king_')
    const pattern =
      event.protection === 'defensive_stance'
        ? 'ripple'
        : (enemyPatterns[creature.replace(/^king_/, '')] ?? 'ripple')
    const impacts: CombatImpact[] =
      event.amount && event.amount > 0
        ? [
            {
              target: 'player',
              pattern,
              amount: event.amount,
              delay: 0,
              intense: boss || creature === 'wild_wolf' || event.upgraded,
            },
          ]
        : []
    const retaliation =
      event.skillId === 'counterattack' ? event.hits?.[0] : undefined
    if (retaliation && retaliation > 0)
      impacts.push({
        target: 'enemy',
        pattern: 'slash',
        amount: retaliation,
        delay: hitInterval,
      })
    return impacts
  }

  if (event.kind === 'attack') {
    if (!event.amount || event.amount <= 0) return []
    return [
      {
        target: 'enemy',
        pattern: event.strengthened
          ? 'double-ring'
          : family === 'sword'
            ? 'slash'
            : family === 'bow'
              ? 'point'
              : 'ripple',
        amount: event.amount,
        delay: 0,
      },
    ]
  }

  if (event.kind !== 'skill' || !event.skillId) return []
  if (event.skillId === 'defensive_stance' || event.skillId === 'counterattack')
    return [
      {
        target: 'initiative',
        pattern:
          event.skillId === 'defensive_stance' ? 'shield' : 'counter-ready',
        intense: event.upgraded,
        delay: 0,
      },
    ]

  const pattern = offensiveSkills[event.skillId]
  const hits = event.hits?.filter((amount) => amount > 0) ?? []
  return hits.map((amount, index) => ({
    target: 'enemy',
    pattern,
    intense: event.upgraded,
    amount,
    delay: index * hitInterval,
    offset: hits.length > 1 ? (index % 2 === 0 ? -1 : 1) : 0,
  }))
}
