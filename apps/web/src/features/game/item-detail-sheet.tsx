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
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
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
  inCombat = false,
  rewardsOpen = false,
}: {
  entry: InventoryEntry
  player: Character
  onClose: () => void
  onAction: (action: ItemAction, quantity?: number) => Promise<boolean>
  pending: ItemAction | null
  error: ItemFeedback | null
  inCombat?: boolean
  rewardsOpen?: boolean
}) {
  const sliderId = useId()
  const [selected, setSelected] = useState(1)
  const [showBagFull, setShowBagFull] = useState(false)
  const [dismissedBagError, setDismissedBagError] =
    useState<ItemFeedback | null>(null)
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
    chest,
    type,
    action,
    label,
    usefulQuantity,
    projectedHp,
    experience,
    bagFull,
  } = getItemDetailModel(player, entry, selected)
  const image = getItemImage(entry.image)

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
    else if (bagFull) setShowBagFull(true)
    else void onAction(action)
  }

  const bagError = error?.code === 'INV-08' && equipped
  const bagNoticeOpen = showBagFull || (bagError && error !== dismissedBagError)
  const feedback = error && !bagError && (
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
            {!equipped && !inCombat && (
              <Button
                variant="outline"
                disabled={pending !== null}
                onClick={() => requestConfirmation('discard')}
              >
                Descartar
              </Button>
            )}
            {entry.type !== 'material' && (!inCombat || action === 'use') && (
              <Button
                variant="solid"
                disabled={
                  pending !== null ||
                  (chest
                    ? rewardsOpen
                    : consumable && quantity > usefulQuantity)
                }
                loading={pending === action}
                loadingLabel="Atualizando"
                onClick={runPrimary}
              >
                {label}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-3 p-4">
          <ItemDescription entry={entry} />
          {!consumable && entry.type !== 'material' && (
            <ItemAttributeComparison player={player} entry={entry} />
          )}
          {entry.stackable && !chest && (
            <QuantitySlider
              id={sliderId}
              value={quantity}
              max={entry.quantity}
              snapTo={usefulQuantity}
              disabled={pending !== null}
              onChange={setSelected}
            />
          )}
          {confirm === null && feedback}
        </div>
      </BottomSheet>
      {bagNoticeOpen && (
        <ConfirmationModal
          open
          title="Mochila cheia"
          cancelLabel="Fechar"
          onCancel={() => {
            setShowBagFull(false)
            setDismissedBagError(error)
          }}
        >
          <Text as="p" variant="body-sm">
            Libere um espaço na mochila para desequipar este item.
          </Text>
        </ConfirmationModal>
      )}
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

function ItemDescription({ entry }: { entry: InventoryEntry }) {
  const amount =
    'healing' in entry
      ? entry.healing
      : 'experiencePerUnit' in entry
        ? entry.experiencePerUnit
        : null
  const unit = 'healing' in entry ? 'HP' : 'XP'
  const value = amount === null ? null : `${amount} ${unit}`
  const start = value === null ? -1 : entry.description.lastIndexOf(value)
  return (
    <Text as="p" variant="body-sm" tone="tertiary">
      {amount !== null && value !== null && start >= 0 ? (
        <>
          {entry.description.slice(0, start)}
          <span
            className={
              amount < 0 ? 'text-[var(--danger)]' : 'text-[var(--success)]'
            }
          >
            {numberFormatter.format(amount)} {unit}
          </span>
          {entry.description.slice(start + value.length)}
        </>
      ) : (
        entry.description
      )}
    </Text>
  )
}
