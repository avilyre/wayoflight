import { useId, useState } from 'react'
import type {
  Character,
  InventoryEntry,
  ItemAction,
} from '@/shared/lib/character'
import { getItemImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { Button } from '@/shared/ui/button'
import { QuantitySlider } from '@/shared/ui/quantity-slider'
import { ItemAttributeComparison } from './item-attribute-comparison'
import { Text } from '@/shared/ui/text'

const number = new Intl.NumberFormat('pt-BR')

export interface ItemFeedback {
  message: string
  code: string
}

export function ItemDetailSheet({
  entry,
  player,
  onClose,
  onAction,
  pending,
  error,
}: {
  entry: InventoryEntry
  player: Character
  onClose: () => void
  onAction: (action: ItemAction, quantity?: number) => Promise<boolean>
  pending: ItemAction | null
  error: ItemFeedback | null
}) {
  const sliderId = useId()
  const [selected, setSelected] = useState(1)
  const [confirmation, setConfirmation] = useState<{
    quantity: number
    revision: number
  } | null>(null)
  const confirm =
    confirmation?.revision === player.inventoryRevision
      ? confirmation.quantity
      : null
  const quantity = Math.min(selected, entry.quantity)
  const image = getItemImage(entry.image)
  const equipped = entry.equippedSlot !== null
  const consumable = entry.type === 'consumable'
  const type = consumable
    ? 'Consumível'
    : entry.type === 'weapon'
      ? 'Arma'
      : 'Armadura'
  const action = consumable ? 'use' : equipped ? 'unequip' : 'equip'
  const label = consumable ? 'Consumir' : equipped ? 'Desequipar' : 'Equipar'
  const fullHealth = player.currentHp >= player.maxHp
  const bagFull =
    equipped && player.inventory.length >= player.inventoryCapacity

  async function discard(amount: number) {
    if (await onAction('discard', amount)) {
      setConfirmation(null)
      setSelected(1)
    }
  }

  async function runPrimary() {
    if ((await onAction(action)) && consumable)
      setSelected(Math.min(quantity, Math.max(1, entry.quantity - 1)))
  }

  const feedback = error && (
    <Text as="p" role="alert" variant="body-sm">
      {error.message} {error.code}
    </Text>
  )

  return (
    <>
      <BottomSheet
        open
        title={entry.name}
        subtitle={equipped ? `${type} equipada` : type}
        onClose={onClose}
        dismissDisabled={pending !== null}
        icon={
          image && <img src={image} alt="" className="size-10 object-contain" />
        }
        footerRight={
          <>
            {!equipped && (
              <Button
                variant="outline"
                disabled={pending !== null}
                onClick={() =>
                  setConfirmation({
                    quantity,
                    revision: player.inventoryRevision,
                  })
                }
              >
                Descartar
              </Button>
            )}
            <Button
              variant="solid"
              disabled={
                pending !== null || (consumable && fullHealth) || bagFull
              }
              loading={pending === action}
              loadingLabel="Atualizando"
              onClick={() => void runPrimary()}
            >
              {label}
            </Button>
          </>
        }
      >
        <div className="space-y-3 p-4">
          <Text as="p" variant="body-sm" tone="tertiary">
            {entry.description}
          </Text>
          <ItemAttributeComparison player={player} entry={entry} />
          {entry.stackable && (
            <div className="space-y-2">
              <QuantitySlider
                id={sliderId}
                label="Quantidade para descarte"
                value={quantity}
                max={entry.quantity}
                disabled={pending !== null}
                onChange={setSelected}
              />
              <p className="text-center text-xs text-[var(--text-secondary)]">
                Disponível: {number.format(entry.quantity)}
              </p>
            </div>
          )}
          {consumable && fullHealth && (
            <Text as="p" variant="body-sm">
              Sua vida já está cheia.
            </Text>
          )}
          {bagFull && (
            <Text as="p" variant="body-sm">
              Libere um espaço na mochila para desequipar.
            </Text>
          )}
          {confirm === null && feedback}
        </div>
      </BottomSheet>
      {confirm !== null && (
        <ConfirmationModal
          open
          title={confirm === 1 ? 'Descartar item?' : 'Descartar itens?'}
          danger
          cancelLabel="Cancelar"
          confirmLabel="Descartar"
          onCancel={() => setConfirmation(null)}
          onConfirm={() => void discard(confirm)}
          loading={pending === 'discard'}
          loadingLabel="Descartando"
        >
          <div className="space-y-2">
            <Text as="p">
              {entry.name} · {number.format(confirm)}{' '}
              {confirm === 1 ? 'unidade' : 'unidades'}
            </Text>
            <Text as="p" variant="body-sm">
              Esta ação é permanente.
            </Text>
            {feedback}
          </div>
        </ConfirmationModal>
      )}
    </>
  )
}
