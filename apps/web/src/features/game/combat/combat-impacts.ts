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

const weaponAttackPatterns: Record<Family, Pattern> = {
  sword: 'slash',
  bow: 'point',
}

const enemyImpacts: Record<string, { pattern: Pattern; intense?: boolean }> = {
  enemy_slime: { pattern: 'ripple' },
  enemy_king_slime: { pattern: 'ripple', intense: true },
  enemy_wolf: { pattern: 'claws' },
  enemy_wild_wolf: { pattern: 'claws', intense: true },
  enemy_king_wolf: { pattern: 'claws', intense: true },
  enemy_bee: { pattern: 'point' },
  enemy_bandit: { pattern: 'slash' },
  enemy_goblin: { pattern: 'cross' },
  enemy_king_goblin: { pattern: 'cross', intense: true },
  enemy_skeleton: { pattern: 'ripple' },
  enemy_king_skull: { pattern: 'ripple', intense: true },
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

function hitImpacts(event: BattleEvent, enemyId: string): CombatImpact[] {
  const enemy = enemyImpacts[enemyId]
  const pattern =
    event.protection === 'defensive_stance'
      ? 'ripple'
      : (enemy?.pattern ?? 'ripple')
  const impacts: CombatImpact[] =
    event.amount && event.amount > 0
      ? [
          {
            target: 'player',
            pattern,
            amount: event.amount,
            delay: 0,
            intense: enemy?.intense || event.upgraded || undefined,
          },
        ]
      : []
  const retaliation =
    event.skillId === 'counterattack' ? event.hits?.[0] : undefined
  if (retaliation && retaliation > 0) {
    impacts.push({
      target: 'enemy',
      pattern: 'slash',
      amount: retaliation,
      delay: hitInterval,
    })
  }
  return impacts
}

function attackImpacts(
  event: BattleEvent,
  family?: Family | null,
): CombatImpact[] {
  if (!event.amount || event.amount <= 0) return []
  const pattern = event.strengthened
    ? 'double-ring'
    : family
      ? weaponAttackPatterns[family]
      : 'ripple'
  return [
    {
      target: 'enemy',
      pattern,
      amount: event.amount,
      delay: 0,
    },
  ]
}

function skillImpacts(event: BattleEvent): CombatImpact[] {
  if (!event.skillId) return []
  if (
    event.skillId === 'defensive_stance' ||
    event.skillId === 'counterattack'
  ) {
    return [
      {
        target: 'initiative',
        pattern:
          event.skillId === 'defensive_stance' ? 'shield' : 'counter-ready',
        intense: event.upgraded,
        delay: 0,
      },
    ]
  }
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

export function combatImpacts(
  event: BattleEvent | undefined,
  family?: Family | null,
  enemyId = '',
): CombatImpact[] {
  if (!event) return []
  if (event.kind === 'hit') return hitImpacts(event, enemyId)
  if (event.kind === 'attack') return attackImpacts(event, family)
  if (event.kind === 'skill') return skillImpacts(event)
  return []
}
