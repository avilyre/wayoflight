import { expect, it } from 'vitest'
import { schedule } from './combat-engine.js'
import {
  advanceCooldowns,
  canUseSkill,
  enemyStrike,
  playerAttack,
  setCooldown,
} from './combat-skills.js'
import type { Battle, SkillState } from './combat-store.js'
import { masteryVictory } from '../masteries/mastery-catalog.js'

const player = { strength: 30, defense: 0, speed: 30 }
const enemy = { ...player, strength: 0 }
const battle = (hp: number): Battle => ({
  id: 'test',
  locationId: 'garden',
  enemyId: 'enemy_slime',
  hp,
  revision: 0,
  searchUntil: 0,
  initiative: schedule(
    { player: 0, enemy: 0 },
    { player: 30, enemy: 30 },
    0,
    'player',
  ),
})

it('consumes a single mark across both arrows and skips a redundant lethal hit', () => {
  const state: SkillState = { family: 'bow', level: 10, cooldowns: {} }
  const target = battle(35)
  expect(
    playerAttack(target, state, player, enemy, 'precise_shot').hits,
  ).toEqual([15])
  expect(
    playerAttack(target, state, player, enemy, 'double_shot').hits,
  ).toEqual([expect.closeTo(9.6), expect.closeTo(9.6)])
  expect(state.marked).toBe(false)
  expect(
    playerAttack(battle(1), state, player, enemy, 'double_shot').hits,
  ).toEqual([1])
  expect(
    playerAttack(
      battle(50),
      state,
      player,
      { ...enemy, defense: 60 },
      'piercing_arrow',
    ).amount,
  ).toBeCloseTo((1.23 * 10 * 60) / 78)
})

it('shares arc cooldowns and re-enables the skills after three actions', () => {
  const state: SkillState = { family: 'bow', level: 10, cooldowns: {} }
  setCooldown(state, 'piercing_arrow')
  for (let action = 0; action < 3; action++) {
    expect(canUseSkill(state, 'double_shot')).toBe(false)
    expect(canUseSkill(state, 'piercing_arrow')).toBe(false)
    advanceCooldowns(state)
  }
  expect(canUseSkill(state, 'double_shot')).toBe(true)
  expect(canUseSkill(state, 'piercing_arrow')).toBe(true)
})

it('consumes upgraded protection once and reserves the buff for a basic attack', () => {
  const state: SkillState = { family: 'sword', level: 10, cooldowns: {} }
  const target = battle(100)
  expect(
    playerAttack(target, state, player, enemy, 'defensive_stance'),
  ).toEqual({
    kind: 'skill',
    skillId: 'defensive_stance',
    hits: [],
    upgraded: true,
  })
  expect(canUseSkill(state, 'counterattack')).toBe(false)
  expect(enemyStrike(state, 20)).toEqual({
    amount: 3,
    protection: 'defensive_stance',
    upgraded: true,
  })
  expect(enemyStrike(state, 20)).toEqual({
    amount: 20,
    protection: undefined,
    upgraded: false,
  })
  expect(playerAttack(target, state, player, enemy, 'power_strike')).toEqual({
    kind: 'skill',
    skillId: 'power_strike',
    hits: [16.5],
    amount: 16.5,
    upgraded: true,
  })
  expect(playerAttack(target, state, player, enemy)).toEqual({
    kind: 'attack',
    amount: 15,
    strengthened: true,
  })
  expect(playerAttack(target, state, player, enemy)).toEqual({
    kind: 'attack',
    amount: 10,
  })
})

it('reports every crossed milestone and limits the credit to the mastery cap', () => {
  expect(masteryVictory('bow', 5, 40)).toMatchObject({
    xp: 20,
    level: 6,
    unlocked: ['double_shot'],
    upgraded: ['precise_shot'],
  })
  expect(masteryVictory('sword', 54, 40)).toMatchObject({
    xp: 1,
    totalXp: 55,
    level: 10,
    unlocked: ['counterattack'],
  })
})
