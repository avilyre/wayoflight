import { MasteryProgress } from './masteries/mastery-sheet'
import { useId, useState } from 'react'
import type {
  Character,
  InventoryEntry,
  ItemAction,
} from '@/shared/lib/character'
import { ItemDetails } from './item-details'
import { getItemDetailModel } from './item-detail-model'
import { ItemActionConfirmation } from './item-action-confirmation'
import type { ItemFeedback } from './use-inventory'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { Button } from '@/shared/ui/button'
import { QuantitySlider } from '@/shared/ui/quantity-slider'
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
  const mastery = player.masteries?.find(
    ({ family }) => family === entry.masteryFamily,
  )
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
    action,
    label,
    usefulQuantity,
    bagFull,
  } = getItemDetailModel(player, entry, selected)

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
      <ItemDetails
        entry={entry}
        player={player}
        onClose={onClose}
        dismissDisabled={pending !== null}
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
                variant={action === 'unequip' ? 'outline' : 'solid'}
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
        {mastery && (
          <>
            <MasteryProgress mastery={mastery} />
            <Text as="p" variant="body-sm">
              {
                mastery.skills.filter((skill) => skill.level <= mastery.level)
                  .length
              }{' '}
              de {mastery.skills.length} habilidades aprendidas
            </Text>
          </>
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
      </ItemDetails>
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
          confirmation={confirm}
          loading={pending === confirm.action}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => void confirmAction()}
          feedback={feedback}
        />
      )}
    </>
  )
}
