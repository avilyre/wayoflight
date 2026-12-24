import { expect, it } from 'vitest'
import {
  combatImpacts,
  hitInterval,
  impactDuration,
  impactLifetime,
} from './combat-impacts'

it('distinguishes unarmed, sword, bow and strengthened attacks', () => {
  const event = { kind: 'attack', amount: 5 } as const
  expect(combatImpacts(event)[0]?.pattern).toBe('ripple')
  expect(combatImpacts(event, 'sword')[0]?.pattern).toBe('slash')
  expect(combatImpacts(event, 'bow')[0]?.pattern).toBe('point')
  expect(
    combatImpacts({ ...event, strengthened: true }, 'sword')[0],
  ).toMatchObject({
    pattern: 'double-ring',
    amount: 5,
  })
})

it.each([
  ['power_strike', 'heavy-slash', 'enemy'],
  ['defensive_stance', 'shield', 'initiative'],
  ['counterattack', 'counter-ready', 'initiative'],
  ['precise_shot', 'focus', 'enemy'],
  ['double_shot', 'point', 'enemy'],
  ['piercing_arrow', 'pierce', 'enemy'],
] as const)('presents %s with its own impact', (skillId, pattern, target) => {
  expect(
    combatImpacts({
      kind: 'skill',
      skillId,
      hits: target === 'enemy' ? [3] : [],
      upgraded: true,
    })[0],
  ).toMatchObject({ pattern, target, intense: true })
})

it.each([
  ['slime', 'ripple'],
  ['king_slime', 'ripple'],
  ['wolf', 'claws'],
  ['wild_wolf', 'claws'],
  ['king_wolf', 'claws'],
  ['bee', 'point'],
  ['bandit', 'slash'],
  ['goblin', 'cross'],
  ['king_goblin', 'cross'],
  ['skeleton', 'ripple'],
  ['king_skull', 'ripple'],
  ['unknown', 'ripple'],
])('presents incoming damage from %s', (creature, pattern) => {
  expect(
    combatImpacts({ kind: 'hit', amount: 6 }, null, `enemy_${creature}`)[0],
  ).toMatchObject({
    target: 'player',
    pattern,
    amount: 6,
    intense:
      creature.startsWith('king_') || creature === 'wild_wolf' || undefined,
  })
})

it('uses the number of actual double shot hits and staggers their timing and position', () => {
  const event = { kind: 'skill', skillId: 'double_shot' } as const
  expect(combatImpacts({ ...event, hits: [1] })).toMatchObject([
    { amount: 1, delay: 0, offset: 0 },
  ])
  expect(combatImpacts({ ...event, hits: [3, 1] })).toMatchObject([
    { amount: 3, delay: 0, offset: -1 },
    { amount: 1, delay: hitInterval, offset: 1 },
  ])
})

it('distinguishes a defended hit, a retaliation and a lethal hit before retaliation', () => {
  const hit = { kind: 'hit', amount: 2 } as const
  expect(
    combatImpacts(
      { ...hit, protection: 'defensive_stance' },
      null,
      'enemy_wolf',
    ),
  ).toMatchObject([{ target: 'player', pattern: 'ripple', amount: 2 }])
  expect(
    combatImpacts({
      ...hit,
      protection: 'counterattack',
      skillId: 'counterattack',
      hits: [1],
    }),
  ).toMatchObject([
    { target: 'player', pattern: 'ripple', amount: 2, delay: 0 },
    { target: 'enemy', pattern: 'slash', amount: 1, delay: hitInterval },
  ])
  expect(combatImpacts({ ...hit, protection: 'counterattack' })).toHaveLength(1)
  expect(combatImpacts({ ...hit, amount: 0 })).toEqual([])
  expect(combatImpacts({ kind: 'consume', amount: 10 })).toEqual([])
})

it('computes total duration from the latest staggered impact', () => {
  expect(impactDuration([])).toBe(0)
  expect(
    impactDuration([{ target: 'enemy', pattern: 'slash', delay: 0 }]),
  ).toBe(impactLifetime)
  expect(
    impactDuration([
      { target: 'player', pattern: 'ripple', delay: 0 },
      { target: 'enemy', pattern: 'slash', delay: hitInterval },
    ]),
  ).toBe(impactLifetime + hitInterval)
})
