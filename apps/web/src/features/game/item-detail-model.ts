import type {
  Character,
  InventoryEntry,
  ItemAction,
} from '@/shared/lib/character'

export function getItemDetailModel(
  player: Character,
  entry: InventoryEntry,
  selected: number,
) {
  const quantity = Math.min(selected, entry.quantity)
  const equipped = entry.equippedSlot !== null
  const consumable = entry.type === 'consumable'
  const type = consumable
    ? 'Consumível'
    : entry.type === 'material'
      ? 'Material'
      : entry.type === 'weapon'
        ? 'Arma'
        : 'Armadura'
  const chest = 'opensChest' in entry
  const action: Exclude<ItemAction, 'discard'> = chest
    ? 'open'
    : consumable
      ? 'use'
      : equipped
        ? 'unequip'
        : 'equip'
  const label = chest
    ? 'Abrir'
    : consumable
      ? 'Consumir'
      : equipped
        ? 'Desequipar'
        : 'Equipar'
  const missingHp = player.maxHp - player.currentHp
  const healing = 'healing' in entry ? entry.healing : 0
  const experience =
    'experiencePerUnit' in entry ? entry.experiencePerUnit * quantity : null
  const usefulQuantity =
    'maxUsefulQuantity' in entry
      ? entry.maxUsefulQuantity
      : healing > 0
        ? Math.ceil(missingHp / healing)
        : 0
  const projectedHp = player.currentHp + Math.min(missingHp, healing * quantity)
  const bagFull =
    equipped && player.inventory.length >= player.inventoryCapacity

  return {
    quantity,
    equipped,
    consumable,
    chest,
    type,
    action,
    label,
    usefulQuantity,
    projectedHp,
    experience,
    bagFull,
  }
}
