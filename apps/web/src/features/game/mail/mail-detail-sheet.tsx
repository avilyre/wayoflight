import { useId } from 'react'
import { formatGold } from '@/shared/lib/format-gold'
import { getGameImage, getItemImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { ItemSlot } from '@/shared/ui/item-slot'
import { SlotGrid } from '@/shared/ui/slot-grid'
import { Text } from '@/shared/ui/text'
import { DetailDescription } from '../detail-description'
import type { MailEntry } from './mail-api'
import { formatMailExpiration } from './mail-format'

export function MailDetailSheet({
  mail,
  pending,
  onMarkRead,
  onClaim,
  onClose,
}: {
  mail: MailEntry
  pending: boolean
  onMarkRead: () => void
  onClaim: () => void
  onClose: () => void
}) {
  const rewardsId = useId()
  const expirationLabel = formatMailExpiration(mail.expiresAt)

  return (
    <BottomSheet
      open
      title={mail.title}
      subtitle={expirationLabel}
      dismissDisabled={pending}
      onClose={onClose}
      icon={
        <img
          src={getGameImage('materials', 'scroll')}
          alt=""
          className="size-10 object-contain"
        />
      }
      footerRight={
        mail.hasRewards ? (
          <Button
            variant="solid"
            disabled={mail.claimed || pending}
            loading={pending}
            loadingLabel="Resgatando"
            onClick={onClaim}
          >
            {mail.claimed ? 'Resgatado' : 'Resgatar'}
          </Button>
        ) : (
          <Button
            variant="solid"
            disabled={mail.read || pending}
            loading={pending}
            loadingLabel="Marcando como lido"
            onClick={onMarkRead}
          >
            {mail.read ? 'Lido' : 'Marcar como lido'}
          </Button>
        )
      }
    >
      <div className="space-y-4 p-4">
        <div className="space-y-2">
          {mail.paragraphs.map((paragraph, index) => (
            <DetailDescription key={index}>{paragraph}</DetailDescription>
          ))}
        </div>

        {mail.hasRewards && (
          <section className="space-y-2">
            <Text as="h3" id={rewardsId} variant="label-mono">
              Recompensas
            </Text>
            <SlotGrid labelledBy={rewardsId}>
              {mail.gold > 0 && (
                <li>
                  <ItemSlot
                    label={`Ouro, ${formatGold(mail.gold)}`}
                    quantity={mail.gold}
                    quantityLabel={formatGold(mail.gold)}
                    stackable
                  >
                    <img src={getGameImage('interface', 'coins')} alt="" />
                  </ItemSlot>
                </li>
              )}
              {mail.rewards.flatMap((reward, rewardIndex) => {
                const image = getItemImage(reward.image)
                if (reward.stackable) {
                  return [
                    <li key={`${rewardIndex}:${reward.itemId}`}>
                      <ItemSlot
                        label={reward.name}
                        quantity={reward.quantity}
                        stackable
                      >
                        {image && <img src={image} alt="" />}
                      </ItemSlot>
                    </li>,
                  ]
                }
                return Array.from({ length: reward.quantity }, (_, index) => (
                  <li key={`${rewardIndex}:${reward.itemId}:${index}`}>
                    <ItemSlot label={reward.name}>
                      {image && <img src={image} alt="" />}
                    </ItemSlot>
                  </li>
                ))
              })}
            </SlotGrid>
          </section>
        )}
      </div>
    </BottomSheet>
  )
}
