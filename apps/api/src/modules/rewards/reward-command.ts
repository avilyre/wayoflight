import type { Pool } from 'pg'
import { characterTransaction } from '../characters/character-transaction.js'
import {
  presentCharacter,
  updateCharacterInventory,
} from '../characters/character-store.js'
import { activeCombat } from '../combat/combat-store.js'
import { acquireInventoryItem } from '../inventory/inventory-acquisition.js'
import { InventoryError, removeItem } from '../inventory/inventory-engine.js'
import { persistEntries } from '../inventory/inventory-store.js'
import { itemDefinition } from '../items/item-catalog.js'
import { rollChest } from './reward-roll.js'
import { readRewards, rewardItem, saveRewards } from './reward-store.js'

export const rewardErrors = {
  'REW-01': 400,
  'REW-02': 409,
  'REW-03': 409,
  'REW-04': 500,
} as const

export class RewardError extends Error {
  constructor(readonly code: keyof typeof rewardErrors) {
    super(code)
  }
}

export type RewardCommand =
  | { kind: 'read' }
  | { kind: 'claim'; rewardId: string; lineId: string }
  | { kind: 'close'; rewardId: string; abandon: boolean }
  | {
      kind: 'open'
      rewardId: string
      characterId: string
      revision: number
      entryId: string
    }

export function executeReward(
  pool: Pool,
  userId: string,
  command: RewardCommand,
) {
  return characterTransaction(pool, userId, async (client, row) => {
    const reward = await readRewards(client, row.id)
    const character = presentCharacter(row, row.entries)
    if (command.kind === 'read') return { reward, character }
    if (await activeCombat(client, row.id)) throw new InventoryError('INV-13')
    if (command.kind === 'open') {
      if (reward?.id === command.rewardId && reward.source === 'chest')
        return { reward, character }
      if (reward) throw new RewardError('REW-03')
      if (
        row.id !== command.characterId ||
        row.inventoryRevision !== command.revision
      )
        throw new InventoryError('INV-03')
      const entry = row.entries.find(({ id }) => id === command.entryId)
      if (!entry) throw new InventoryError('INV-02')
      if (!('opensChest' in itemDefinition(entry.itemId)))
        throw new InventoryError('INV-05')
      const entries = removeItem(row.entries, entry, 1)
      const bundle = {
        id: command.rewardId,
        source: 'chest' as const,
        gold: 0,
        experience: 0,
        items: [rewardItem(rollChest(), 1)],
      }
      await persistEntries(client, row.id, row.entries, entries)
      const updated = await updateCharacterInventory(client, row.id, row)
      await saveRewards(client, row.id, bundle)
      return { reward: bundle, character: presentCharacter(updated, entries) }
    }
    if (!reward && command.kind === 'close') return { reward: null, character }
    if (!reward || reward.id !== command.rewardId)
      throw new RewardError('REW-02')
    if (command.kind === 'close') {
      if (!command.abandon && reward.items.some((item) => !item.claimed))
        throw new RewardError('REW-03')
      await client.query(
        'DELETE FROM character_rewards WHERE character_id = $1',
        [row.id],
      )
      return { reward: null, character }
    }
    const item = reward.items.find(({ id }) => id === command.lineId)
    if (!item) throw new RewardError('REW-02')
    if (item.claimed) return { reward, character }
    const result = await acquireInventoryItem(
      client,
      row,
      item.itemId,
      item.quantity,
    )
    item.claimed = true
    await saveRewards(client, row.id, reward)
    return { reward, character: result.character }
  })
}
