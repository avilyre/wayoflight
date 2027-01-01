import { useId, useState } from 'react'
import { toast } from 'sonner'
import type { Character } from '@/shared/lib/character'
import { formatGold } from '@/shared/lib/format-gold'
import { formatItemLabel } from '@/shared/lib/item-label'
import { Button } from '@/shared/ui/button'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { QuantitySlider } from '@/shared/ui/quantity-slider'
import { Text } from '@/shared/ui/text'
import { ItemDetails } from '../item-details'
import { GoldPriceInput } from './gold-price-input'
import { canReceiveMarketItem, type MarketListing } from './market-api'

export function BuyListingDetail({
  listing,
  player,
  pending,
  onClose,
  onBuy,
}: {
  listing: MarketListing
  player: Character
  pending: boolean
  onClose: () => void
  onBuy: (quantity: number) => Promise<boolean>
}) {
  const sliderId = useId()
  const [selected, setSelected] = useState(1)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const quantity = listing.item.stackable
    ? Math.min(selected, listing.quantity)
    : 1
  const totalPrice = quantity * listing.unitPrice

  function requestBuy() {
    if (listing.isOwnListing) return
    if (player.gold < totalPrice) {
      toast.error('Ouro insuficiente para esta compra.', {
        description: 'MKT-08',
        toasterId: 'gathering',
      })
      return
    }
    if (!canReceiveMarketItem(player, listing.item)) {
      toast.error('A mochila está cheia.', {
        description: 'INV-08',
        toasterId: 'gathering',
      })
      return
    }
    setConfirmOpen(true)
  }

  async function confirmBuy() {
    if (await onBuy(quantity)) setConfirmOpen(false)
  }

  return (
    <>
      <ItemDetails
        entry={listing.item}
        player={player}
        onClose={onClose}
        dismissDisabled={pending}
        footerRight={
          <>
            <GoldPriceInput readOnly value={totalPrice} />
            <Button
              variant="solid"
              disabled={pending || listing.isOwnListing}
              onClick={requestBuy}
            >
              Comprar
            </Button>
          </>
        }
      >
        {listing.item.stackable && (
          <QuantitySlider
            id={sliderId}
            value={quantity}
            max={listing.quantity}
            disabled={pending || listing.isOwnListing}
            onChange={setSelected}
          />
        )}
      </ItemDetails>

      {confirmOpen && (
        <ConfirmationModal
          open
          title={quantity === 1 ? 'Comprar item?' : 'Comprar itens?'}
          cancelLabel="Cancelar"
          confirmLabel="Comprar"
          loading={pending}
          loadingLabel="Comprando"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void confirmBuy()}
        >
          <div className="space-y-1">
            <Text as="p">
              {formatItemLabel({ ...listing.item, quantity }, 'x')}
            </Text>
            <Text as="p" variant="body-sm" tone="secondary">
              Total: {formatGold(totalPrice)} de ouro
            </Text>
          </div>
        </ConfirmationModal>
      )}
    </>
  )
}
