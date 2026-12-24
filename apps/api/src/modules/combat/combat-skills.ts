import type { Attributes } from '../characters/character-stats.js'
import { skills, type SkillId } from '../masteries/mastery-catalog.js'
import { damage, remainingHp } from './combat-engine.js'
import type { Battle, SkillState } from './combat-store.js'

const cooldownSlot = (id: SkillId) =>
  id === 'piercing_arrow' ? 'double_shot' : id

export function skillCooldown(state: SkillState, id: SkillId) {
  return state.cooldowns[cooldownSlot(id)] ?? 0
}

export function canUseSkill(state: SkillState, id: string): id is SkillId {
  if (!Object.hasOwn(skills, id)) return false
  const skill = skills[id as SkillId]
  return (
    skill.family === state.family &&
    state.level >= skill.level &&
    skillCooldown(state, id as SkillId) === 0 &&
    !(state.protection && (id === 'defensive_stance' || id === 'counterattack'))
  )
}

export function advanceCooldowns(state: SkillState) {
  for (const id of Object.keys(state.cooldowns) as SkillId[]) {
    const remaining = skillCooldown(state, id)
    if (remaining <= 1) delete state.cooldowns[id]
    else state.cooldowns[id] = remaining - 1
  }
}

function strike(battle: Battle, amount: number) {
  const hit = Math.min(battle.hp, amount)
  battle.hp = remainingHp(battle.hp, hit)
  return hit
}

function isSkillUpgraded(state: SkillState, id?: SkillId) {
  const skill = id && skills[id]
  return Boolean(skill && 'upgrade' in skill && state.level >= skill.upgrade)
}

export function playerAttack(
  battle: Battle,
  state: SkillState,
  player: Attributes,
  enemy: Attributes,
  id?: SkillId,
): NonNullable<Battle['event']> {
  const base = damage(player.strength, enemy.defense)
  const upgraded = isSkillUpgraded(state, id)
  if (id === 'defensive_stance' || id === 'counterattack') {
    state.protection = id
    return {
      kind: 'skill' as const,
      skillId: id,
      hits: [],
      ...(upgraded ? { upgraded: true } : {}),
    }
  }

  const mark = state.marked ? 1.2 : 1
  state.marked = id === 'precise_shot'
  const strengthened = Boolean(state.strengthened)
  let hits: number[]
  switch (id) {
    case 'power_strike':
      hits = [strike(battle, base * (upgraded ? 1.65 : 1.5))]
      break
    case 'precise_shot':
      hits = [strike(battle, base * mark * (upgraded ? 1.5 : 1.35))]
      break
    case 'double_shot': {
      const amount = base * mark * (upgraded ? 0.8 : 0.75)
      hits = [strike(battle, amount)]
      if (battle.hp > 0) hits.push(strike(battle, amount))
      break
    }
    case 'piercing_arrow':
      hits = [
        strike(
          battle,
          1.23 * mark * damage(player.strength, 0.3 * enemy.defense),
        ),
      ]
      break
    default:
      hits = [strike(battle, base * mark * (state.strengthened ? 1.5 : 1))]
      state.strengthened = false
  }
  const amount = hits.reduce((sum, hit) => sum + hit, 0)
  return id
    ? {
        kind: 'skill' as const,
        skillId: id,
        hits,
        amount,
        ...(upgraded ? { upgraded: true } : {}),
      }
    : {
        kind: 'attack' as const,
        amount,
        ...(strengthened ? { strengthened: true } : {}),
      }
}

export function setCooldown(state: SkillState, id: SkillId) {
  state.cooldowns[cooldownSlot(id)] = skills[id].cooldown
}

export function enemyStrike(state: SkillState, amount: number) {
  const protection = state.protection
  delete state.protection
  if (protection === 'defensive_stance') {
    state.strengthened = true
    const upgraded = isSkillUpgraded(state, protection)
    return {
      amount: amount * (upgraded ? 0.15 : 0.25),
      protection,
      upgraded,
    }
  }
  return {
    amount: protection === 'counterattack' ? amount * 0.5 : amount,
    protection,
    upgraded: false,
  }
}

export function retaliate(
  battle: Battle,
  player: Attributes,
  enemy: Attributes,
) {
  return strike(battle, 1.25 * damage(player.strength, enemy.defense))
}
