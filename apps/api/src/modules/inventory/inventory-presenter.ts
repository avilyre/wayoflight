import { itemDefinition, type Attributes } from './item-catalog.js'
import {
  backpack,
  effectiveAttributes,
  inventoryCapacity,
  projectEquipment,
  type Entry,
} from './inventory-engine.js'

export function presentInventory(base: Attributes, entries: Entry[]) {
  function present(entry: Entry) {
    const definition = itemDefinition(entry.itemId)
    return {
      ...entry,
      ...definition,
      projectedAttributes:
        definition.type !== 'consumable' && entry.equippedSlot === null
          ? effectiveAttributes(base, projectEquipment(entries, entry, 'equip'))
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
