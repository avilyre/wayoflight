import { formatGold } from '@/shared/lib/format-gold'
import { getGameImage, getItemImage } from '@/shared/lib/game-images'
import { formatItemLabel } from '@/shared/lib/item-label'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'
import { ListEntry } from '@/shared/ui/list-entry'
import type { AcquiredItem } from './acquired-item'

export function ItemsAcquiredOverlay({
  items,
  gold = 0,
  returnFocus,
  onClose,
}: {
  items: readonly AcquiredItem[]
  gold?: number
  returnFocus?: HTMLElement
  onClose: () => void
}) {
  const hasGold = Number.isSafeInteger(gold) && gold > 0
  const singleItem = !hasGold && items.length === 1 && items[0]?.quantity === 1
  const heading =
    hasGold && items.length === 0
      ? 'Recompensa obtida'
      : singleItem
        ? 'Item obtido'
        : 'Itens obtidos'

  return (
    <FeedbackOverlay
      heading={heading}
      onClose={onClose}
      returnFocus={returnFocus}
    >
      <ul
        aria-label="Itens recebidos"
        className="relative z-10 mt-4 max-h-[55svh] space-y-3 overflow-y-auto"
      >
        {hasGold && (
          <li>
            <ListEntry
              icon={
                <img
                  src={getGameImage('interface', 'coins')}
                  alt=""
                  className="size-8 object-contain"
                />
              }
              title={`Ouro ×${formatGold(gold)}`}
            />
          </li>
        )}
        {items.map((item, index) => {
          const image = getItemImage(item.image)
          return (
            <li key={`${item.itemId}:${index}`}>
              <ListEntry
                icon={
                  image && (
                    <img src={image} alt="" className="size-8 object-contain" />
                  )
                }
                title={formatItemLabel(item)}
              />
            </li>
          )
        })}
      </ul>
    </FeedbackOverlay>
  )
}
