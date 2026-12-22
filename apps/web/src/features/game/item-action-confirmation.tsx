import type { InventoryEntry, ItemAction } from '@/shared/lib/character'
import type { ReactNode } from 'react'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { formatItemLabel } from '@/shared/lib/item-label'
import { Text } from '@/shared/ui/text'

interface ItemActionConfirmationProps {
  entry: Pick<InventoryEntry, 'name' | 'stackable'>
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
  entry,
  confirmation: { action, quantity },
  loading,
  onCancel,
  onConfirm,
  feedback,
}: ItemActionConfirmationProps) {
  const confirmingUse = action === 'use'
  const confirmLabel = confirmingUse ? 'Consumir' : 'Descartar'
  return (
    <ConfirmationModal
      open
      title={`${confirmLabel} ${quantity === 1 ? 'item' : 'itens'}?`}
      danger={!confirmingUse}
      confirmVariant={confirmingUse ? 'solid' : 'outline'}
      cancelLabel="Cancelar"
      confirmLabel={confirmLabel}
      onCancel={onCancel}
      onConfirm={onConfirm}
      loading={loading}
      loadingLabel={confirmingUse ? 'Consumindo' : 'Descartando'}
    >
      <div className="space-y-2">
        <Text as="p">{formatItemLabel({ ...entry, quantity }, 'x')}</Text>
        {feedback}
      </div>
    </ConfirmationModal>
  )
}
