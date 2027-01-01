import { MasteryRewardContent } from '../masteries/mastery-reward'
import { useRef, useState } from 'react'
import { formatGold } from '@/shared/lib/format-gold'
import { getGameImage, getItemImage } from '@/shared/lib/game-images'
import { formatItemLabel } from '@/shared/lib/item-label'
import { numberFormatter } from '@/shared/lib/number-format'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'
import { ListEntry } from '@/shared/ui/list-entry'
import { Button } from '@/shared/ui/button'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { gameCommand, type RewardResponse, type Reward } from './combat-api'

export function RewardOverlay({
  reward,
  onUpdate,
  onInventory,
  onError,
}: {
  reward: Reward
  onUpdate: (response: RewardResponse) => void
  onInventory: () => void
  onError: (error: unknown) => void
}) {
  const [pending, setPending] = useState<string>()
  const [confirm, setConfirm] = useState(false)
  const inFlight = useRef(false)
  const pendingItems = reward.items.some((item) => !item.claimed)

  async function send(lineId?: string) {
    if (inFlight.current) return
    inFlight.current = true
    setPending(lineId ?? 'close')
    try {
      const response = lineId
        ? await gameCommand('rewards/claim', { rewardId: reward.id, lineId })
        : await gameCommand('rewards/close', {
            rewardId: reward.id,
            abandon: confirm,
          })
      onUpdate(response)
    } catch (error) {
      onError(error)
    } finally {
      setPending(undefined)
      inFlight.current = false
    }
  }

  function close() {
    if (inFlight.current) return
    if (pendingItems) setConfirm(true)
    else void send()
  }

  return (
    <>
      <FeedbackOverlay
        mode="interactive"
        dismissDisabled={pending !== undefined}
        heading={
          reward.source === 'combat' ? 'Recompensas' : 'Recompensa do baú'
        }
        onClose={close}
      >
        <ul
          aria-label="Recompensas"
          className="mt-4 max-h-[48dvh] space-y-2 overflow-y-auto"
          role="list"
        >
          {reward.source === 'combat' && (
            <>
              <li>
                <ListEntry
                  icon={<RewardImage src={getGameImage('interface', 'star')} />}
                  title={`Experiência ×${numberFormatter.format(reward.experience)}`}
                />
              </li>
              <li>
                <ListEntry
                  icon={
                    <RewardImage src={getGameImage('interface', 'coins')} />
                  }
                  title={`Ouro ×${formatGold(reward.gold)}`}
                />
              </li>
            </>
          )}
          {reward.mastery && (
            <li>
              <MasteryRewardContent reward={reward.mastery} />
            </li>
          )}
          {reward.items.map((item) => (
            <li key={item.id}>
              <ListEntry
                icon={<RewardImage src={getItemImage(item.image)} />}
                title={formatItemLabel(item)}
                action={
                  <Button
                    variant="solid"
                    size="sm"
                    disabled={item.claimed || pending !== undefined}
                    loading={pending === item.id}
                    loadingLabel={`Pegando ${item.name}`}
                    aria-label={`Pegar ${item.name}`}
                    onClick={() => void send(item.id)}
                  >
                    Pegar
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
        <footer className="mt-4 flex justify-center">
          <Button
            variant="outline"
            onClick={onInventory}
            disabled={pending !== undefined}
          >
            <img
              src={getGameImage('interface', 'backpack')}
              alt=""
              className="size-5 object-contain"
            />
            Inventário
          </Button>
        </footer>
      </FeedbackOverlay>
      {confirm && (
        <ConfirmationModal
          open
          title="Deixar itens para trás?"
          cancelLabel="Cancelar"
          confirmLabel="Continuar"
          danger
          loading={pending === 'close'}
          onConfirm={() => void send()}
          onCancel={() => setConfirm(false)}
        >
          Os itens que você ainda não pegou serão perdidos permanentemente.
        </ConfirmationModal>
      )}
    </>
  )
}

function RewardImage({ src }: { src?: string }) {
  return src && <img src={src} alt="" className="size-8 object-contain" />
}
