import { expect, it } from 'vitest'
import {
  baseStatsForLevel,
  experienceForNextLevel,
  grantExperience,
  remainingExperience,
} from './character-progression.js'

const initial = {
  level: 1,
  experience: 0,
  currentHp: 50,
  ...baseStatsForLevel(1),
}

it('advances across every threshold and preserves missing HP', () => {
  let state: Parameters<typeof grantExperience>[0] = initial
  let spent = 0
  for (let level = 1; level < 30; level++) {
    const threshold = 20 * level
    expect(experienceForNextLevel(level)).toBe(threshold)
    expect(grantExperience(state, threshold - 1)).toMatchObject({
      level,
      experience: threshold - 1,
    })
    state = grantExperience(state, threshold)
    spent += threshold
    expect(state).toEqual({
      level: level + 1,
      experience: 0,
      strength: 30 + level * 0.5,
      defense: 30 + level * 0.25,
      speed: 30,
      currentHp: 50 + level * 4,
      maxHp: 100 + level * 4,
    })
    expect(grantExperience(initial, spent)).toEqual(state)
  }
  expect(spent).toBe(8700)
  expect(remainingExperience(initial)).toBe(spent)
  expect(grantExperience(initial, Number.MAX_SAFE_INTEGER)).toEqual(state)
  expect(grantExperience(state, 300)).toBe(state)
  expect(experienceForNextLevel(30)).toBeNull()
})

it('carries surplus XP and grows full HP to the new maximum', () => {
  expect(grantExperience({ ...initial, currentHp: 100 }, 150)).toMatchObject({
    level: 4,
    experience: 30,
    currentHp: 112,
    maxHp: 112,
  })
  for (const invalid of [0, -1, 1.5, NaN, Infinity])
    expect(() => grantExperience(initial, invalid)).toThrow(RangeError)
})
