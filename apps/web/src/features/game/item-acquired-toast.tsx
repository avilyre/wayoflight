import { toast } from 'sonner'
import { getItemImage } from '@/shared/lib/game-images'
import { raiseGameToasts } from '@/shared/ui/game-toaster'
import type { AcquiredItem } from './acquired-item'

export function showItemAcquiredToast(item: AcquiredItem, id: string) {
  const label = item.stackable ? `${item.name} x${item.quantity}` : item.name
  const image = getItemImage(item.image)
  raiseGameToasts()
  toast(label, {
    id,
    toasterId: 'gathering',
    icon: image && <img src={image} alt="" className="size-8 object-contain" />,
  })
}
