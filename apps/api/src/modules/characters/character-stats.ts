import { characterBalance } from './character-balance.js'

export type Attributes = Record<'strength' | 'defense' | 'speed', number>

export function effectiveStats(
  base: Attributes,
  modifiers: Partial<Attributes>[],
) {
  const total = { ...base }
  const keys = ['strength', 'defense', 'speed'] as const
  for (const modifier of modifiers)
    for (const key of keys) total[key] += modifier[key] ?? 0
  for (const key of keys)
    total[key] = Math.max(
      characterBalance.minimum[key],
      Math.round(total[key] * 100) / 100,
    )
  return total
}
