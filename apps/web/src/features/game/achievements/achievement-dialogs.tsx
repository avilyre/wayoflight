import { AchievementDetailSheet } from './achievement-detail-sheet'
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
  | { type: 'city' }
  | { type: 'inventory'; slot: AchievementSlot; achievementId?: string }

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
  const [selection, setSelection] = useState<{
    source: AchievementSheetSource
    id: string
  }>()
  const [replacement, setReplacement] = useState<Achievement>()
  const [noticeIds, setNoticeIds] = useState<string[]>([])
  const unacknowledged = achievements.filter((item) => !item.acknowledged)
  const notice = noticeIds.length
    ? achievements.filter(({ id }) => noticeIds.includes(id))
    : unacknowledged
  const showNotice = canNotify && !source && notice.length > 0

  const directId =
    source?.type === 'inventory' ? source.achievementId : undefined
  const selectedId =
    directId ?? (selection?.source === source ? selection.id : undefined)
  const detail = achievements.find(({ id }) => id === selectedId)

  function closeDetail() {
    if (directId) onClose()
    else setSelection(undefined)
  }

  function finishAction() {
    setSelection(undefined)
    if (source?.type === 'inventory') onClose()
  }

  async function equip(achievement: Achievement, slot: AchievementSlot) {
    if (
      !(await act({ action: 'equip', achievementId: achievement.id, slot }))
    ) {
      setReplacement(undefined)
      return
    }
    setReplacement(undefined)
    finishAction()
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

  function actOnAchievement(achievement: Achievement) {
    if (achievement.equippedSlot === null) chooseSlot(achievement)
    else
      void act({ action: 'remove', achievementId: achievement.id }).then(
        (ok) => {
          if (ok) finishAction()
        },
      )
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
      {source && !directId && (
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
                      onOpen={() => setSelection({ source, id: item.id })}
                      onAction={() => actOnAchievement(item)}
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
      {detail && (
        <AchievementDetailSheet
          achievement={detail}
          pending={pending}
          onAction={() => actOnAchievement(detail)}
          onClose={closeDetail}
        />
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
