import type { Family, SkillId } from '@/shared/lib/mastery'
import type { BattleEvent } from './combat-api'

type Pattern =
  | 'ripple'
  | 'slash'
  | 'point'
  | 'double-ring'
  | 'heavy-slash'
  | 'shield'
  | 'counter'
  | 'counter-ready'
  | 'focus'
  | 'pierce'
  | 'gel'
  | 'claws'
  | 'sting'
  | 'cross'
  | 'spectral'

const skills = {
  power_strike: 'heavy-slash',
  defensive_stance: 'shield',
  counterattack: 'counter',
  precise_shot: 'focus',
  double_shot: 'point',
  piercing_arrow: 'pierce',
} satisfies Record<SkillId, Pattern>

const enemyPatterns: Record<string, Pattern> = {
  slime: 'gel',
  wolf: 'claws',
  wild_wolf: 'claws',
  bee: 'sting',
  bandit: 'slash',
  goblin: 'cross',
  skull: 'spectral',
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
  damageTone?: 'defense' | 'strengthened' | 'counter'
}

export interface ImpactBatch {
  id: string
  impacts: CombatImpact[]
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
    const shielded = event.protection === 'defensive_stance'
    const pattern = shielded
      ? 'shield'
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
              damageTone: shielded ? 'defense' : undefined,
            },
          ]
        : []
    const retaliation =
      event.skillId === 'counterattack' ? event.hits?.[0] : undefined
    if (retaliation && retaliation > 0)
      impacts.push({
        target: 'enemy',
        pattern: 'counter',
        amount: retaliation,
        delay: hitInterval,
        damageTone: 'counter',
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
        damageTone: event.strengthened ? 'strengthened' : undefined,
      },
    ]
  }

  if (event.kind !== 'skill' || !event.skillId) return []
  const pattern = skills[event.skillId]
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
