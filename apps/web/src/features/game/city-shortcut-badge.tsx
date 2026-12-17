import { toast } from 'sonner'
import { getGameImage, type gameImages } from '@/shared/lib/game-images'
import { Button } from '@/shared/ui/button'

export type CityShortcut = {
  name: string
  image: (typeof gameImages.interface)[number]
  detail?: string
}

export function CityShortcutBadge({ name, image, detail }: CityShortcut) {
  return (
    <Button variant="outline" onClick={() => toast(name)}>
      <img
        src={getGameImage('interface', image)}
        alt=""
        className="size-6 object-contain"
      />
      <span>{detail ? `${name}: ${detail}` : name}</span>
    </Button>
  )
}
