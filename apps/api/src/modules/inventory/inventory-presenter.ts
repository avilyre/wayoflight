import type { Attributes } from '../characters/character-stats.js'
import { itemDefinition } from '../items/item-catalog.js'
import {
  backpack,
  effectiveAttributes,
  inventoryCapacity,
  projectEquipment,
  type Entry,
} from './inventory-engine.js'

export function presentInventory(
  base: Attributes,
  entries: Entry[],
  remainingXp: number,
) {
  function present(entry: Entry) {
    const definition = itemDefinition(entry.itemId)
    return {
      ...entry,
      ...definition,
      ...('experiencePerUnit' in definition && {
        maxUsefulQuantity: Math.min(
          entry.quantity,
          Math.ceil(remainingXp / definition.experiencePerUnit),
        ),
      }),
      projectedAttributes:
        definition.type !== 'consumable'
          ? effectiveAttributes(
              base,
              projectEquipment(
                entries,
                entry,
                entry.equippedSlot ? 'unequip' : 'equip',
              ),
            )
          : null,
    }
  }
  const weapon = entries.find((entry) => entry.equippedSlot === 'weapon')
  const armor = entries.find((entry) => entry.equippedSlot === 'armor')
  return {
    baseAttributes: base,
    ...effectiveAttributes(base, entries),
    inventoryCapacity,
    inventory: backpack(entries).map(present),
    equipment: {
      weapon: weapon ? present(weapon) : null,
      armor: armor ? present(armor) : null,
    },
  }
}
