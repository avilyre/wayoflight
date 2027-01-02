import { itemDefinition } from '../items/item-catalog.js'
import { hasMailRewards, splitMailParagraphs } from './mail-engine.js'
import type { CharacterMailRow } from './mail-store.js'

export function presentMail(row: CharacterMailRow) {
  return {
    id: row.id,
    title: row.title,
    paragraphs: splitMailParagraphs(row.body),
    gold: row.gold,
    rewards: row.rewards.map(({ itemId, quantity }) => {
      const item = itemDefinition(itemId)
      return {
        itemId,
        name: item.name,
        image: item.image,
        stackable: item.stackable,
        quantity,
      }
    }),
    hasRewards: hasMailRewards(row),
    read: row.readAt !== null,
    claimed: row.claimedAt !== null,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  }
}
