import { getGameImage, resolveGameImage } from '@/shared/lib/game-images'
import { Button } from '@/shared/ui/button'
import { ListEntry } from '@/shared/ui/list-entry'
import type { Achievement } from './achievement-api'

export function AchievementEntry({
  achievement,
  pending,
  action,
  onAction,
  onOpen,
}: {
  achievement: Achievement
  pending?: string
  action?: 'Equipar' | 'Remover' | 'Substituir'
  onAction?: () => void
  onOpen?: () => void
}) {
  return (
    <ListEntry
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
      title={achievement.name}
      description={achievement.description}
      onClick={onOpen}
      action={
        action && (
          <Button
            variant={action === 'Remover' ? 'outline' : 'solid'}
            size="sm"
            disabled={pending !== undefined}
            loading={pending === achievement.id}
            loadingLabel={`Atualizando ${achievement.name}`}
            aria-label={`${action} ${achievement.name}`}
            onClick={onAction}
          >
            {action}
          </Button>
        )
      }
    />
  )
}
