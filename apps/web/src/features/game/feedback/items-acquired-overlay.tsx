import { getItemImage } from '@/shared/lib/game-images'
import { numberFormatter } from '@/shared/lib/number-format'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'
import { ListEntry } from '@/shared/ui/list-entry'
import type { AcquiredItem } from './acquired-item'

export function ItemsAcquiredOverlay({
  items,
  returnFocus,
  onClose,
}: {
  items: readonly AcquiredItem[]
  returnFocus?: HTMLElement
  onClose: () => void
}) {
  const single = items.length === 1 && items[0]?.quantity === 1

  return (
    <FeedbackOverlay
      heading={single ? 'Item obtido' : 'Itens obtidos'}
      closeLabel="Fechar feedback de itens"
      onClose={onClose}
      returnFocus={returnFocus}
    >
      <ul
        aria-label="Itens recebidos"
        className="relative z-10 mt-4 max-h-[55svh] space-y-3 overflow-y-auto"
        onClick={onClose}
      >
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
                title={`${item.name} ×${numberFormatter.format(item.quantity)}`}
              />
            </li>
          )
        })}
      </ul>
    </FeedbackOverlay>
  )
}
