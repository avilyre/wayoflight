import { randomUUID } from 'node:crypto'
import type { Pool } from 'pg'
import {
  presentCharacter,
  updateCharacterInventory,
} from '../characters/character-store.js'
import { characterTransaction } from '../characters/character-transaction.js'
import { activeCombat } from '../combat/combat-store.js'
import { describeAcquisition } from '../inventory/inventory-acquisition.js'
import { InventoryError } from '../inventory/inventory-engine.js'
import { persistEntries } from '../inventory/inventory-store.js'
import { readRewards } from '../rewards/reward-store.js'
import { recipes } from './crafting-catalog.js'
import { CraftingError, craftItems } from './crafting-engine.js'

export interface CraftCommand {
  characterId: string
  revision: number
  recipeId: string
  quantity: number
}

export function executeCraft(
  pool: Pool,
  userId: string,
  command: CraftCommand,
) {
  return characterTransaction(pool, userId, async (client, character) => {
    if (
      character.id !== command.characterId ||
      character.inventoryRevision !== command.revision
    )
      throw new InventoryError('INV-03')
    if (await activeCombat(client, character.id))
      throw new InventoryError('INV-13')
    if (await readRewards(client, character.id))
      throw new CraftingError('CRF-04')

    const recipe = recipes.find(({ id }) => id === command.recipeId)
    if (!recipe) throw new CraftingError('CRF-02')
    const entries = craftItems(
      recipe,
      character.entries,
      command.quantity,
      randomUUID,
    )
    await persistEntries(client, character.id, character.entries, entries)
    const updated = await updateCharacterInventory(
      client,
      character.id,
      character,
    )
    return {
      character: presentCharacter(updated, entries),
      acquired: describeAcquisition(recipe.outputItemId, command.quantity),
    }
  })
}
