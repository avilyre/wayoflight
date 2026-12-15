import { useId, useState } from 'react'
import type {
  Character,
  InventoryEntry,
  ItemAction,
} from '@/shared/lib/character'
import { getItemImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { numberFormatter } from '@/shared/lib/number-format'
import { getItemDetailModel } from './item-detail-model'
import { ItemActionConfirmation } from './item-action-confirmation'
import type { ItemFeedback } from './use-inventory'
import { Input } from '@/shared/ui/input'
import { Button } from '@/shared/ui/button'
import { QuantitySlider } from '@/shared/ui/quantity-slider'
import { ItemAttributeComparison } from './item-attribute-comparison'
import { Text } from '@/shared/ui/text'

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
  const [typedQuantity, setTypedQuantity] = useState<string | null>(null)
  const chosen =
    typedQuantity === null
      ? Math.min(selected, entry.quantity)
      : Number(typedQuantity)
  const validQuantity =
    (typedQuantity === null || /^\d+$/.test(typedQuantity)) &&
    Number.isSafeInteger(chosen) &&
    chosen > 0 &&
    chosen <= entry.quantity
  function selectQuantity(value: number) {
    setSelected(value)
    setTypedQuantity(null)
  }
  const [confirmation, setConfirmation] = useState<{
    action: 'use' | 'discard'
    quantity: number
    revision: number
  } | null>(null)
  const confirm =
    confirmation?.revision === player.inventoryRevision ? confirmation : null
  const {
    quantity,
    equipped,
    consumable,
    type,
    action,
    label,
    usefulQuantity,
    exceedsUsefulQuantity,
    projectedHp,
    experience,
    bagFull,
  } = getItemDetailModel(player, entry, validQuantity ? chosen : selected)
  const image = getItemImage(entry.image)

  function requestConfirmation(action: 'use' | 'discard') {
    setConfirmation({ action, quantity, revision: player.inventoryRevision })
  }

  async function confirmAction() {
    if (confirm && (await onAction(confirm.action, confirm.quantity))) {
      setConfirmation(null)
      selectQuantity(1)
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
                disabled={pending !== null || !validQuantity}
                onClick={() => requestConfirmation('discard')}
              >
                Descartar
              </Button>
            )}
            <Button
              variant="solid"
              disabled={
                pending !== null ||
                !validQuantity ||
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
          {experience === null ? (
            <ItemAttributeComparison
              player={player}
              entry={entry}
              projectedHp={projectedHp}
            />
          ) : (
            (!validQuantity || quantity <= usefulQuantity) && (
              <Text as="p" variant="body-sm">
                {!validQuantity
                  ? 'Informe uma quantidade inteira dentro do estoque.'
                  : `Experiência recebida: +${numberFormatter.format(experience)} XP`}
              </Text>
            )
          )}
          {experience !== null && (
            <div className="flex items-center gap-2">
              <label htmlFor={`${sliderId}-exact`} className="text-sm">
                Quantidade exata
              </label>
              <Input
                id={`${sliderId}-exact`}
                inputMode="numeric"
                value={typedQuantity ?? String(quantity)}
                onChange={(event) =>
                  setTypedQuantity(event.currentTarget.value)
                }
                disabled={pending !== null}
                aria-invalid={!validQuantity}
              />
              <Button
                variant="outline"
                disabled={pending !== null || usefulQuantity === 0}
                onClick={() => selectQuantity(usefulQuantity)}
              >
                Máx.
              </Button>
            </div>
          )}
          {entry.stackable && (
            <div className="space-y-2">
              <QuantitySlider
                id={sliderId}
                value={quantity}
                max={entry.quantity}
                disabled={pending !== null}
                onChange={selectQuantity}
              />
              <p className="text-center text-xs text-[var(--text-secondary)]">
                Disponível: {numberFormatter.format(entry.quantity)}
              </p>
            </div>
          )}
          {experience !== null && usefulQuantity === 0 && (
            <Text as="p" variant="body-sm">
              Nível máximo atingido.
            </Text>
          )}
          {experience !== null &&
            usefulQuantity > 0 &&
            validQuantity &&
            quantity > usefulQuantity && (
              <Text as="p" variant="body-sm">
                Limite útil: {numberFormatter.format(usefulQuantity)} unidades.
              </Text>
            )}
          {experience === null && exceedsUsefulQuantity && (
            <Text as="p" variant="body-sm">
              Para recuperar a vida, selecione até{' '}
              {numberFormatter.format(usefulQuantity)}{' '}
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
        <ItemActionConfirmation
          entry={entry}
          player={player}
          confirmation={confirm}
          projectedHp={projectedHp}
          experience={experience}
          loading={pending === confirm.action}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => void confirmAction()}
          feedback={feedback}
        />
      )}
    </>
  )
}
