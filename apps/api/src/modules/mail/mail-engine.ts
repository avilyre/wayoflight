import { maxPostgresInteger } from '../inventory/inventory-engine.js'
import { itemDefinition } from '../items/item-catalog.js'

export const mailRetentionDays = 30

export interface MailRewardEntry {
  itemId: string
  quantity: number
}

export const mailErrors = {
  'MAIL-01': 400,
  'MAIL-02': 404,
  'MAIL-03': 409,
  'MAIL-04': 409,
  'MAIL-05': 500,
} as const

export class MailError extends Error {
  constructor(readonly code: keyof typeof mailErrors) {
    super(code)
  }
}

export function hasMailRewards(mail: {
  gold: number
  rewards: readonly MailRewardEntry[]
}) {
  return mail.gold > 0 || mail.rewards.length > 0
}

export function splitMailParagraphs(body: string): string[] {
  return body
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

export function validateMailRewards(
  rewards: readonly MailRewardEntry[],
): MailRewardEntry[] {
  return rewards.map(({ itemId, quantity }) => {
    itemDefinition(itemId)
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > maxPostgresInteger
    )
      throw new MailError('MAIL-01')
    return { itemId, quantity }
  })
}
