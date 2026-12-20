import type { InventoryEntry, ItemAction } from '@/shared/lib/character'
import type { ReactNode } from 'react'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { numberFormatter } from '@/shared/lib/number-format'
import { Text } from '@/shared/ui/text'

interface ItemActionConfirmationProps {
  entry: Pick<InventoryEntry, 'name'>
  confirmation: {
    action: Extract<ItemAction, 'use' | 'discard'>
    quantity: number
  }
  loading: boolean
  onCancel: () => void
  onConfirm: () => void
  feedback: ReactNode
}

export function ItemActionConfirmation({
  entry: { name },
  confirmation: { action, quantity },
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
        <Text as="p">{`${name} x${formattedQuantity}`}</Text>
        {feedback}
      </div>
    </ConfirmationModal>
  )
}
