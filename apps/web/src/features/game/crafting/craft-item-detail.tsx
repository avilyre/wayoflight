import { useId, useState } from 'react'
import type { Character } from '@/shared/lib/character'
import { getItemImage } from '@/shared/lib/game-images'
import { Button } from '@/shared/ui/button'
import { ItemSlot } from '@/shared/ui/item-slot'
import { QuantitySlider } from '@/shared/ui/quantity-slider'
import { SlotGrid } from '@/shared/ui/slot-grid'
import { Text } from '@/shared/ui/text'
import { ItemDetails } from '../item-details'
import type { CraftRecipe } from './crafting-api'

export function CraftItemDetail({
  recipe,
  player,
  fresh,
  pending,
  onClose,
  onCraft,
}: {
  recipe: CraftRecipe
  player: Character
  fresh: boolean
  pending: boolean
  onClose: () => void
  onCraft: (quantity: number) => void
}) {
  const requirementsId = useId()
  const quantityId = useId()
  const [selected, setSelected] = useState(1)
  // Even when quantity one is blocked, a larger batch may empty an ingredient slot.
  const quantity = Math.min(selected, Math.max(1, recipe.maxQuantity))
  const missing = quantity > recipe.maxByIngredients
  const bagFull =
    recipe.minQuantity === null ||
    quantity < recipe.minQuantity ||
    quantity > recipe.maxQuantity
  return (
    <ItemDetails
      entry={recipe.item}
      player={player}
      onClose={onClose}
      dismissDisabled={pending}
      footerRight={
        <Button
          variant="solid"
          disabled={!fresh || pending || missing || bagFull}
          onClick={() => onCraft(quantity)}
        >
          Construir
        </Button>
      }
    >
      <Text as="h3" id={requirementsId} variant="label-mono">
        Requisitos
      </Text>
      <SlotGrid labelledBy={requirementsId}>
        {recipe.requirements.map((ingredient) => {
          const required = ingredient.quantity * quantity
          const enough = ingredient.available >= required
          return (
            <li key={ingredient.itemId}>
              <ItemSlot
                label={`${ingredient.name}, ${ingredient.available} disponíveis de ${required} necessários`}
              >
                <img src={getItemImage(ingredient.image)} alt="" />
              </ItemSlot>
              <Text
                as="span"
                aria-hidden="true"
                variant="label-mono"
                className={`block max-w-16 break-all text-center tracking-normal ${enough ? 'text-[var(--success)]' : 'text-[var(--danger)]'}`}
              >
                {ingredient.available}/{required}
              </Text>
            </li>
          )
        })}
      </SlotGrid>
      {recipe.item.stackable &&
        recipe.minQuantity !== null &&
        recipe.maxQuantity >= recipe.minQuantity &&
        recipe.maxQuantity > 1 && (
          <QuantitySlider
            id={quantityId}
            value={quantity}
            max={recipe.maxQuantity}
            onChange={setSelected}
            disabled={!fresh || pending}
          />
        )}
      {fresh && (missing || bagFull) && (
        <Text as="p" variant="body-sm" tone="tertiary">
          {missing
            ? 'Materiais insuficientes.'
            : 'A mochila não tem espaço para esta quantidade.'}
        </Text>
      )}
    </ItemDetails>
  )
}
