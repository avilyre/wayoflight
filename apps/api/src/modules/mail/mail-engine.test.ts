import { describe, expect, it } from 'vitest'
import {
  hasMailRewards,
  MailError,
  splitMailParagraphs,
  validateMailRewards,
} from './mail-engine.js'

describe('mail-engine', () => {
  it('detects rewards from gold or catalog items', () => {
    expect(hasMailRewards({ gold: 0, rewards: [] })).toBe(false)
    expect(hasMailRewards({ gold: 10, rewards: [] })).toBe(true)
    expect(
      hasMailRewards({
        gold: 0,
        rewards: [{ itemId: 'mat_wood', quantity: 1 }],
      }),
    ).toBe(true)
  })

  it('splits paragraphs cleanly across single and multiple newlines', () => {
    expect(
      splitMailParagraphs('  Primeiro parágrafo.\n\nSegundo.\r\nTerceiro.  '),
    ).toEqual(['Primeiro parágrafo.', 'Segundo.', 'Terceiro.'])
  })

  it('validates catalog items and rejects invalid quantities', () => {
    expect(validateMailRewards([{ itemId: 'mat_wood', quantity: 3 }])).toEqual([
      { itemId: 'mat_wood', quantity: 3 },
    ])
    expect(() =>
      validateMailRewards([{ itemId: 'mat_wood', quantity: 0 }]),
    ).toThrow(MailError)
    expect(() =>
      validateMailRewards([{ itemId: 'unknown_item', quantity: 1 }]),
    ).toThrow()
  })
})
