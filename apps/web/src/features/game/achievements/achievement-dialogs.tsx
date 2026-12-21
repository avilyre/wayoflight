import { useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'
import { Text } from '@/shared/ui/text'
import { AchievementEntry } from './achievement-entry'
import {
  achievementSlots,
  type Achievement,
  type AchievementSlot,
} from './achievement-api'
import type { useAchievements } from './use-achievements'

export type AchievementSheetSource =
  { type: 'city' } | { type: 'inventory'; slot: AchievementSlot }

export function AchievementDialogs({
  manager,
  source,
  onClose,
  canNotify,
}: {
  manager: ReturnType<typeof useAchievements>
  source: AchievementSheetSource | null
  onClose: () => void
  canNotify: boolean
}) {
  const { achievements, pending, act } = manager
  const [replacement, setReplacement] = useState<Achievement>()
  const [noticeIds, setNoticeIds] = useState<string[]>([])
  const unacknowledged = achievements.filter((item) => !item.acknowledged)
  const notice = noticeIds.length
    ? achievements.filter(({ id }) => noticeIds.includes(id))
    : unacknowledged
  const showNotice = canNotify && !source && notice.length > 0

  async function equip(achievement: Achievement, slot: AchievementSlot) {
    if (
      !(await act({ action: 'equip', achievementId: achievement.id, slot }))
    ) {
      setReplacement(undefined)
      return
    }
    setReplacement(undefined)
    if (source?.type === 'inventory') onClose()
  }

  function chooseSlot(achievement: Achievement) {
    if (source?.type === 'inventory') {
      void equip(achievement, source.slot)
      return
    }
    const available = achievementSlots.find(
      (slot) => !achievements.some((item) => item.equippedSlot === slot),
    )
    if (available) void equip(achievement, available)
    else setReplacement(achievement)
  }

  async function remove(achievementId: string) {
    if (
      (await act({ action: 'remove', achievementId })) &&
      source?.type === 'inventory'
    )
      onClose()
  }

  async function dismissNotice() {
    if (pending || replacement) return
    const ids = notice.filter((item) => !item.acknowledged).map(({ id }) => id)
    if (
      !ids.length ||
      (await act({ action: 'acknowledge', achievementIds: ids }))
    )
      setNoticeIds([])
  }

  return (
    <>
      {source && (
        <BottomSheet
          open
          size="expanded"
          eyebrow="Suas"
          title="Conquistas"
          icon={
            <img
              src={getGameImage('interface', 'star')}
              alt=""
              className="size-10"
            />
          }
          dismissDisabled={pending !== undefined}
          onClose={onClose}
        >
          <div className="mx-auto max-w-4xl p-3 sm:p-5">
            {achievements.length ? (
              <ul className="space-y-2" role="list">
                {achievements.map((item) => (
                  <li key={item.id}>
                    <AchievementEntry
                      achievement={item}
                      pending={pending}
                      action={
                        item.equippedSlot === null ? 'Equipar' : 'Remover'
                      }
                      onAction={() =>
                        item.equippedSlot === null
                          ? chooseSlot(item)
                          : void remove(item.id)
                      }
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <Text
                variant="body-sm"
                tone="tertiary"
                className="py-8 text-center"
              >
                Você ainda não desbloqueou nenhuma conquista.
              </Text>
            )}
          </div>
        </BottomSheet>
      )}
      {showNotice && (
        <FeedbackOverlay
          heading={notice.length === 1 ? 'Nova conquista' : 'Novas conquistas'}
          closeLabel="Continuar"
          mode="interactive"
          onClose={() => void dismissNotice()}
        >
          <ul className="mt-4 space-y-2" role="list">
            {notice.map((item) => (
              <li key={item.id}>
                <AchievementEntry
                  achievement={item}
                  pending={pending}
                  action={item.equippedSlot === null ? 'Equipar' : undefined}
                  onAction={() => {
                    if (notice.length > 1)
                      setNoticeIds(notice.map(({ id }) => id))
                    chooseSlot(item)
                  }}
                />
              </li>
            ))}
          </ul>
          <Button
            className="mt-4"
            data-feedback-focus
            disabled={pending !== undefined}
            loading={pending === 'acknowledge'}
            onClick={() => void dismissNotice()}
          >
            Continuar
          </Button>
        </FeedbackOverlay>
      )}
      {replacement && (source || showNotice) && (
        <ConfirmationModal
          open
          title="Substituir conquista"
          cancelLabel="Cancelar"
          onCancel={() => setReplacement(undefined)}
          loading={pending !== undefined}
        >
          <ul className="space-y-2" role="list">
            {achievementSlots.map((slot) => {
              const item = achievements.find(
                (entry) => entry.equippedSlot === slot,
              )
              return (
                item && (
                  <li key={slot}>
                    <AchievementEntry
                      achievement={item}
                      pending={pending}
                      action="Substituir"
                      onAction={() => void equip(replacement, slot)}
                    />
                  </li>
                )
              )
            })}
          </ul>
        </ConfirmationModal>
      )}
    </>
  )
}
