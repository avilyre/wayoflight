import { Plus } from 'lucide-react'
import { resolveGameImage } from '@/shared/lib/game-images'
import { Button } from '@/shared/ui/button'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'
import {
  achievementSlots,
  type Achievement,
  type AchievementSlot,
} from './achievement-api'

export function AchievementSlots({
  achievements,
  onOpen,
}: {
  achievements: readonly Achievement[]
  onOpen: (slot: AchievementSlot) => void
}) {
  return (
    <Panel className="space-y-2 p-3">
      <Text as="h3" variant="label-mono" tone="primary">
        Conquistas
      </Text>
      <div className="grid grid-cols-3 gap-1 min-[375px]:gap-2">
        {achievementSlots.map((slot) => {
          const achievement = achievements.find(
            (item) => item.equippedSlot === slot,
          )
          const label = achievement
            ? `Espaço ${slot}: ${achievement.name}`
            : `Espaço ${slot}: equipar conquista`
          return (
            <Button
              key={slot}
              variant="outline"
              size="icon-lg"
              className="aspect-square h-auto w-full max-w-12 rounded-full bg-[var(--panel-muted)] p-0"
              aria-label={label}
              onClick={() => onOpen(slot)}
            >
              {achievement ? (
                <img
                  src={resolveGameImage(achievement.image)}
                  alt=""
                  className="size-3/4 object-contain"
                />
              ) : (
                <Plus aria-hidden="true" className="size-1/2" />
              )}
            </Button>
          )
        })}
      </div>
    </Panel>
  )
}
