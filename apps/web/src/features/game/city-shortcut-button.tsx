import { toast } from 'sonner'
import { getGameImage, type gameImages } from '@/shared/lib/game-images'
import { Button } from '@/shared/ui/button'

export type CityShortcut = {
  name: string
  image: (typeof gameImages.interface)[number]
}

export function CityShortcutButton({ name, image }: CityShortcut) {
  return (
    <Button
      variant="ghost"
      className="h-16 min-w-11 flex-col gap-1 rounded-[var(--rounded-lg)] border-transparent bg-transparent px-0 py-1 text-xs text-[var(--text-primary)] transition-colors hover:bg-[var(--panel-muted)] focus-visible:ring-inset active:bg-[var(--button-background-secondary)]"
      onClick={() => toast(name)}
    >
      <img
        src={getGameImage('interface', image)}
        alt=""
        className="size-8 object-contain"
      />
      <span>{name}</span>
    </Button>
  )
}
