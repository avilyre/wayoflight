import type {
  Character,
  InventoryEntry,
  ItemAction,
} from '@/shared/lib/character'
import type { ReactNode } from 'react'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { numberFormatter } from '@/shared/lib/number-format'
import { Text } from '@/shared/ui/text'

interface ItemActionConfirmationProps {
  entry: Pick<InventoryEntry, 'name'>
  player: Pick<Character, 'currentHp' | 'maxHp'>
  confirmation: {
    action: Extract<ItemAction, 'use' | 'discard'>
    quantity: number
  }
  projectedHp: number
  experience: number | null
  loading: boolean
  onCancel: () => void
  onConfirm: () => void
  feedback: ReactNode
}

export function ItemActionConfirmation({
  entry: { name },
  player: { currentHp, maxHp },
  confirmation: { action, quantity },
  projectedHp,
  experience,
  loading,
  onCancel,
  onConfirm,
  feedback,
}: ItemActionConfirmationProps) {
  const confirmingUse = action === 'use'
  const formattedQuantity = numberFormatter.format(quantity)
  const confirmLabel = confirmingUse ? 'Consumir' : 'Descartar'
  return (
    <ConfirmationModal
      open
      title={`${confirmLabel} ${quantity === 1 ? 'item' : 'itens'}?`}
      danger={!confirmingUse}
      cancelLabel="Cancelar"
      confirmLabel={confirmLabel}
      onCancel={onCancel}
      onConfirm={onConfirm}
      loading={loading}
      loadingLabel={confirmingUse ? 'Consumindo' : 'Descartando'}
    >
      <div className="space-y-2">
        <Text as="p">
          {confirmingUse
            ? `${name} · ${formattedQuantity} ${quantity === 1 ? 'unidade' : 'unidades'}`
            : `${name} x${formattedQuantity}`}
        </Text>
        {confirmingUse && (
          <Text as="p" variant="body-sm">
            {experience !== null
              ? `Experiência recebida: +${numberFormatter.format(experience)} XP`
              : `Vida ${numberFormatter.format(currentHp)}/${numberFormatter.format(maxHp)} › ${numberFormatter.format(projectedHp)}/${numberFormatter.format(maxHp)} (+${numberFormatter.format(projectedHp - currentHp)})`}
          </Text>
        )}
        {feedback}
      </div>
    </ConfirmationModal>
  )
}
