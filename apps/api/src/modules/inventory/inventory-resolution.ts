import {
  experienceForNextLevel,
  grantExperience,
  remainingExperience,
  type Progression,
} from '../characters/character-progression.js'
import { itemDefinition } from '../items/item-catalog.js'
import {
  applyInventoryAction,
  InventoryError,
  type Action,
  type Entry,
} from './inventory-engine.js'

export function resolveInventory<T extends Progression & { entries: Entry[] }>(
  row: T,
  action: Action,
  entryId: string,
  quantity?: number,
) {
  const { entries, ...character } = row
  const next = applyInventoryAction(row, action, entryId, quantity)
  let progression: Progression = { ...character, currentHp: next.currentHp }
  if (action === 'use') {
    const entry = entries.find(({ id }) => id === entryId)!
    const item = itemDefinition(entry.itemId)
    if ('experiencePerUnit' in item) {
      if (experienceForNextLevel(character.level) === null)
        throw new InventoryError('INV-11')
      const units = quantity ?? 1
      if (
        units >
        Math.ceil(remainingExperience(character) / item.experiencePerUnit)
      )
        throw new InventoryError('INV-12')
      progression = {
        ...character,
        ...grantExperience(character, item.experiencePerUnit * units),
      }
    }
  }
  return { next, progression }
}
