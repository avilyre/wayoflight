import type { ReactNode } from 'react'
import type { Character, InventoryEntry } from '@/shared/lib/character'
import { getItemImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { numberFormatter } from '@/shared/lib/number-format'
import { DetailDescription } from './detail-description'
import { ItemAttributeComparison } from './item-attribute-comparison'
import { getItemDetailModel } from './item-detail-model'

export function ItemDetails({
  entry,
  player,
  onClose,
  dismissDisabled,
  footerRight,
  children,
}: {
  entry: InventoryEntry
  player: Character
  onClose: () => void
  dismissDisabled?: boolean
  footerRight: ReactNode
  children: ReactNode
}) {
  const { type, equipped } = getItemDetailModel(player, entry, 1)
  const image = getItemImage(entry.image)
  return (
    <BottomSheet
      open
      title={entry.name}
      subtitle={equipped ? `${type} equipada` : type}
      onClose={onClose}
      dismissDisabled={dismissDisabled}
      icon={
        image && <img src={image} alt="" className="size-10 object-contain" />
      }
      footerRight={footerRight}
    >
      <div className="space-y-3 p-4">
        <ItemDescription entry={entry} />
        {(entry.type === 'weapon' || entry.type === 'armor') && (
          <ItemAttributeComparison player={player} entry={entry} />
        )}
        {children}
      </div>
    </BottomSheet>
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
    <DetailDescription>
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
    </DetailDescription>
  )
}
