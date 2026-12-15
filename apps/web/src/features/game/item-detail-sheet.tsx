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
    action: 'use' | 'discard'
    quantity: number
    revision: number
  } | null>(null)
  const confirm =
    confirmation?.revision === player.inventoryRevision ? confirmation : null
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
  const missingHp = player.maxHp - player.currentHp
  const healing = consumable ? entry.healing : 0
  const usefulQuantity = healing > 0 ? Math.ceil(missingHp / healing) : 0
  const exceedsUsefulQuantity =
    consumable && missingHp > 0 && quantity > usefulQuantity
  const projectedHp = player.currentHp + Math.min(missingHp, healing * quantity)
  const confirmingUse = confirm?.action === 'use'
  const confirmLabel = confirmingUse ? 'Consumir' : 'Descartar'
  const bagFull =
    equipped && player.inventory.length >= player.inventoryCapacity

  function requestConfirmation(action: 'use' | 'discard') {
    setConfirmation({ action, quantity, revision: player.inventoryRevision })
  }

  async function confirmAction() {
    if (confirm && (await onAction(confirm.action, confirm.quantity))) {
      setConfirmation(null)
      setSelected(1)
    }
  }

  function runPrimary() {
    if (action === 'use') requestConfirmation(action)
    else void onAction(action)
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
                onClick={() => requestConfirmation('discard')}
              >
                Descartar
              </Button>
            )}
            <Button
              variant="solid"
              disabled={
                pending !== null ||
                (consumable && quantity > usefulQuantity) ||
                bagFull
              }
              loading={pending === action}
              loadingLabel="Atualizando"
              onClick={runPrimary}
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
          <ItemAttributeComparison
            player={player}
            entry={entry}
            projectedHp={projectedHp}
          />
          {entry.stackable && (
            <div className="space-y-2">
              <QuantitySlider
                id={sliderId}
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
          {exceedsUsefulQuantity && (
            <Text as="p" variant="body-sm">
              Para recuperar a vida, selecione até{' '}
              {number.format(usefulQuantity)}{' '}
              {usefulQuantity === 1 ? 'unidade' : 'unidades'}.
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
          title={`${confirmLabel} ${confirm.quantity === 1 ? 'item' : 'itens'}?`}
          danger={!confirmingUse}
          cancelLabel="Cancelar"
          confirmLabel={confirmLabel}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => void confirmAction()}
          loading={pending === confirm.action}
          loadingLabel={confirmingUse ? 'Consumindo' : 'Descartando'}
        >
          <div className="space-y-2">
            <Text as="p">
              {entry.name} · {number.format(confirm.quantity)}{' '}
              {confirm.quantity === 1 ? 'unidade' : 'unidades'}
            </Text>
            <Text as="p" variant="body-sm">
              {confirmingUse
                ? `Vida ${number.format(player.currentHp)}/${number.format(player.maxHp)} › ${number.format(projectedHp)}/${number.format(player.maxHp)} (+${number.format(projectedHp - player.currentHp)})`
                : 'Esta ação é permanente.'}
            </Text>
            {feedback}
          </div>
        </ConfirmationModal>
      )}
    </>
  )
}
