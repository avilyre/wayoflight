import type { PoolClient } from 'pg'
import type { Entry } from './inventory-engine.js'

export async function persistEntries(
  client: PoolClient,
  characterId: string,
  before: Entry[],
  after: Entry[],
) {
  const next = new Map(after.map((entry) => [entry.id, entry]))
  for (const entry of before) {
    const updated = next.get(entry.id)
    if (!updated) {
      await client.query(
        'DELETE FROM character_items WHERE character_id = $1 AND id = $2',
        [characterId, entry.id],
      )
    } else if (entry.equippedSlot && updated.equippedSlot === null) {
      await client.query(
        'UPDATE character_items SET equipped_slot = NULL WHERE character_id = $1 AND id = $2',
        [characterId, entry.id],
      )
    }
  }
  const previous = new Map(before.map((entry) => [entry.id, entry]))
  for (const entry of after) {
    const old = previous.get(entry.id)
    if (!old) {
      await client.query(
        'INSERT INTO character_items (character_id, id, item_id, quantity, equipped_slot) VALUES ($1, $2, $3, $4, $5)',
        [
          characterId,
          entry.id,
          entry.itemId,
          entry.quantity,
          entry.equippedSlot,
        ],
      )
    } else if (
      old.quantity !== entry.quantity ||
      (entry.equippedSlot && old.equippedSlot !== entry.equippedSlot)
    ) {
      await client.query(
        'UPDATE character_items SET quantity = $3, equipped_slot = $4 WHERE character_id = $1 AND id = $2',
        [characterId, entry.id, entry.quantity, entry.equippedSlot],
      )
    }
  }
}
