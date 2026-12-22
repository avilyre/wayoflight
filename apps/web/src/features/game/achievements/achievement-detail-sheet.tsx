import { getGameImage, resolveGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'
import type { Achievement } from './achievement-api'

export function AchievementDetailSheet({
  achievement,
  pending,
  onAction,
  onClose,
}: {
  achievement: Achievement
  pending?: string
  onAction: () => void
  onClose: () => void
}) {
  const action = achievement.equippedSlot === null ? 'Equipar' : 'Remover'

  return (
    <BottomSheet
      open
      title={achievement.name}
      subtitle="Conquista"
      dismissDisabled={pending !== undefined}
      onClose={onClose}
      icon={
        <img
          src={
            resolveGameImage(achievement.image) ??
            getGameImage('interface', 'star')
          }
          alt=""
          className="size-10 object-contain"
        />
      }
      footerRight={
        <Button
          variant={achievement.equippedSlot === null ? 'solid' : 'outline'}
          disabled={pending !== undefined}
          loading={pending === achievement.id}
          loadingLabel={`Atualizando ${achievement.name}`}
          onClick={onAction}
        >
          {action}
        </Button>
      }
    >
      <div className="p-4">
        <Text variant="body-sm" tone="tertiary" className="wrap-anywhere">
          {achievement.description}
        </Text>
      </div>
    </BottomSheet>
  )
}
