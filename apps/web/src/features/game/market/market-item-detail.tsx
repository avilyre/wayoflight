import { useId, useState } from 'react'
import { toast } from 'sonner'
import type { Character, InventoryEntry } from '@/shared/lib/character'
import { formatGold } from '@/shared/lib/format-gold'
import { formatItemLabel } from '@/shared/lib/item-label'
import { Button } from '@/shared/ui/button'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { QuantitySlider } from '@/shared/ui/quantity-slider'
import { Text } from '@/shared/ui/text'
import { ItemDetails } from '../item-details'
import { GoldPriceInput } from './gold-price-input'
import {
  canReceiveMarketItem,
  maxUnitPrice,
  type MarketListing,
} from './market-api'

export function SellItemDetail({
  entry,
  player,
  activeListingsCount,
  maxListings,
  pending,
  onClose,
  onSell,
}: {
  entry: InventoryEntry
  player: Character
  activeListingsCount: number
  maxListings: number
  pending: boolean
  onClose: () => void
  onSell: (quantity: number, unitPrice: number) => Promise<boolean>
}) {
  const sliderId = useId()
  const [selected, setSelected] = useState(1)
  const [priceText, setPriceText] = useState('0')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const quantity = entry.stackable ? Math.min(selected, entry.quantity) : 1
  const unitPrice = Number.parseInt(priceText, 10) || 0

  function requestSell() {
    if (activeListingsCount >= maxListings) {
      toast.error(`Você já atingiu o limite de ${maxListings} itens à venda.`, {
        description: 'MKT-04',
        toasterId: 'gathering',
      })
      return
    }
    if (unitPrice < 1) {
      toast.error('Informe um valor maior ou igual a 1 para colocar à venda.', {
        toasterId: 'gathering',
      })
      return
    }
    if (unitPrice > maxUnitPrice) {
      toast.error('O preço máximo permitido é 999.999 de ouro.', {
        toasterId: 'gathering',
      })
      return
    }
    setConfirmOpen(true)
  }

  async function confirmSell() {
    if (await onSell(quantity, unitPrice)) setConfirmOpen(false)
  }

  return (
    <>
      <ItemDetails
        entry={entry}
        player={player}
        onClose={onClose}
        dismissDisabled={pending}
        footerRight={
          <>
            <GoldPriceInput
              value={priceText}
              onChange={setPriceText}
              disabled={pending}
            />
            <Button variant="solid" disabled={pending} onClick={requestSell}>
              Vender
            </Button>
          </>
        }
      >
        {entry.stackable && (
          <QuantitySlider
            id={sliderId}
            value={quantity}
            max={entry.quantity}
            disabled={pending}
            onChange={setSelected}
          />
        )}
      </ItemDetails>

      {confirmOpen && (
        <ConfirmationModal
          open
          title="Colocar à venda?"
          cancelLabel="Cancelar"
          confirmLabel="Vender"
          loading={pending}
          loadingLabel="Anunciando"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void confirmSell()}
        >
          <div className="space-y-1">
            <Text as="p">{formatItemLabel({ ...entry, quantity }, 'x')}</Text>
            <Text as="p" variant="body-sm" tone="secondary">
              {entry.stackable
                ? `Preço unitário: ${formatGold(unitPrice)} de ouro`
                : `Preço: ${formatGold(unitPrice)} de ouro`}
            </Text>
          </div>
        </ConfirmationModal>
      )}
    </>
  )
}

export function ManageListingDetail({
  listing,
  player,
  pending,
  onClose,
  onRemove,
}: {
  listing: MarketListing
  player: Character
  pending: boolean
  onClose: () => void
  onRemove: () => Promise<boolean>
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)

  async function confirmRemove() {
    if (await onRemove()) setConfirmOpen(false)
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
            <GoldPriceInput readOnly value={listing.unitPrice} />
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setConfirmOpen(true)}
            >
              Remover
            </Button>
          </>
        }
      >
        {null}
      </ItemDetails>

      {confirmOpen && (
        <ConfirmationModal
          open
          title="Remover da venda?"
          danger
          confirmVariant="outline"
          cancelLabel="Cancelar"
          confirmLabel="Remover"
          loading={pending}
          loadingLabel="Removendo"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void confirmRemove()}
        >
          <Text as="p">{formatItemLabel(listing.item, 'x')}</Text>
        </ConfirmationModal>
      )}
    </>
  )
}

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
