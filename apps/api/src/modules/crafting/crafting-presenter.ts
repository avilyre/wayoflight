import type { StoredCharacter } from '../characters/character-transaction.js'
import { presentInventoryEntry } from '../inventory/inventory-presenter.js'
import { itemDefinition } from '../items/item-catalog.js'
import { recipes } from './crafting-catalog.js'
import { recipeAvailability } from './crafting-engine.js'

export function presentCraftingCatalog(character: StoredCharacter) {
  return {
    characterId: character.id,
    revision: character.inventoryRevision,
    recipes: recipes.map((recipe) => {
      const definition = itemDefinition(recipe.outputItemId)
      const { requirements, maxByIngredients, maxQuantity, minQuantity } =
        recipeAvailability(recipe, character.entries)
      return {
        id: recipe.id,
        category:
          definition.type === 'weapon' || definition.type === 'armor'
            ? 'equipment'
            : definition.type,
        item: presentInventoryEntry(
          character,
          character.entries,
          {
            id: recipe.id,
            itemId: recipe.outputItemId,
            quantity: 1,
            equippedSlot: null,
          },
          0,
          true,
        ),
        requirements: requirements.map(({ itemId, quantity, available }) => {
          const { name, image } = itemDefinition(itemId)
          return { itemId, quantity, available, name, image }
        }),
        maxByIngredients,
        maxQuantity,
        minQuantity: Number.isFinite(minQuantity) ? minQuantity : null,
      }
    }),
  }
}
