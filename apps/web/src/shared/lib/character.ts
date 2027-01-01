import type { Family, Mastery } from './mastery'

export type Attributes = Record<'strength' | 'defense' | 'speed', number>
export type GearSlot = 'weapon' | 'armor'
export type ItemAction = 'equip' | 'unequip' | 'use' | 'discard' | 'open'

export type InventoryEntry = {
  id: string
  itemId?: string
  name: string
  description: string
  image: string
  masteryFamily?: Family
  quantity: number
  equippedSlot: GearSlot | null
  projectedAttributes: Attributes | null
} & (
  | { type: 'material'; stackable: true }
  | { type: GearSlot; stackable: false; modifiers: Partial<Attributes> }
  | { type: 'consumable'; stackable: true; healing: number }
  | { type: 'consumable'; stackable: true; opensChest: true }
  | {
      type: 'consumable'
      stackable: true
      experiencePerUnit: number
      maxUsefulQuantity: number
    }
)

export interface Character {
  masteries?: readonly Mastery[]
  id: string
  name: string
  modelId: string
  level: number
  experience: number
  experienceForNextLevel: number | null
  gold: number
  currentHp: number
  maxHp: number
  strength: number
  defense: number
  speed: number
  baseAttributes: Attributes
  inventory: readonly InventoryEntry[]
  equipment: Record<GearSlot, InventoryEntry | null>
  inventoryCapacity: number
  achievementsRevision: number
  inventoryRevision: number
}
