import { describe, expect, it } from 'vitest'
import {
  calculateTotalPrice,
  isTradableItem,
  marketCategoryForItem,
  MarketError,
  validateUnitPrice,
} from './market-engine.js'

describe('market engine', () => {
  it('classifies tradable items and blocks chests and experience stars', () => {
    expect(isTradableItem('weapon_simple_sword')).toBe(true)
    expect(isTradableItem('armor_simple')).toBe(true)
    expect(isTradableItem('mat_wood')).toBe(true)
    expect(isTradableItem('cons_health_potion')).toBe(true)
    expect(isTradableItem('cons_experience')).toBe(false)
    expect(isTradableItem('item_chest_common')).toBe(false)
  })

  it('maps catalog items to market categories', () => {
    expect(marketCategoryForItem('weapon_simple_sword')).toBe('equipment')
    expect(marketCategoryForItem('armor_simple')).toBe('equipment')
    expect(marketCategoryForItem('mat_wood')).toBe('material')
    expect(marketCategoryForItem('cons_health_potion')).toBe('consumable')
  })

  it('validates unit price bounds and total price calculation', () => {
    expect(validateUnitPrice(1)).toBe(1)
    expect(validateUnitPrice(999_999)).toBe(999_999)
    for (const invalid of [0, -5, 1.5, 1_000_000, '10']) {
      expect(() => validateUnitPrice(invalid)).toThrowError(MarketError)
      try {
        validateUnitPrice(invalid)
      } catch (error) {
        expect((error as MarketError).code).toBe('MKT-02')
      }
    }

    expect(calculateTotalPrice(10, 5)).toBe(50)
    expect(() => calculateTotalPrice(10_000, 999_999)).toThrowError(MarketError)
  })
})
