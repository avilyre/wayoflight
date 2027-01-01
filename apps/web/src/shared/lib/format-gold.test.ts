import { describe, expect, it } from 'vitest'
import { formatGold } from './format-gold'

describe('formatGold', () => {
  it('renders values below 1,000 as plain integers', () => {
    expect(formatGold(0)).toBe('0')
    expect(formatGold(303)).toBe('303')
    expect(formatGold(999)).toBe('999')
  })

  it('abbreviates thousands with truncated pt-BR tenths', () => {
    expect(formatGold(1_000)).toBe('1k')
    expect(formatGold(1_099)).toBe('1k')
    expect(formatGold(1_500)).toBe('1,5k')
    expect(formatGold(1_999)).toBe('1,9k')
    expect(formatGold(90_000)).toBe('90k')
    expect(formatGold(999_999)).toBe('999,9k')
  })

  it('abbreviates millions with truncated pt-BR tenths', () => {
    expect(formatGold(1_000_000)).toBe('1M')
    expect(formatGold(1_250_000)).toBe('1,2M')
    expect(formatGold(25_000_000)).toBe('25M')
  })
})
