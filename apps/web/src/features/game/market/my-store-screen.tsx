import { useContext, useState } from 'react'
import { useNavigate } from 'react-router'
import { getItemImage } from '@/shared/lib/game-images'
import { formatItemLabel } from '@/shared/lib/item-label'
import { ActivityDots } from '@/shared/ui/activity-dots'
import { Button } from '@/shared/ui/button'
import { ItemSlot } from '@/shared/ui/item-slot'
import { ListEntry } from '@/shared/ui/list-entry'
import { Panel } from '@/shared/ui/panel'
import { SlotGrid } from '@/shared/ui/slot-grid'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { ActivityHint } from '../activity-hint'
import { indoorLocations } from '../city-content'
import { GamePlayerContext, type GamePlayer } from '../game-player'
import { InventoryItemSlot } from '../inventory-sheet'
import { MarketPriceBadge } from './gold-price-input'
import { isTradableInventoryEntry, type MarketListing } from './market-api'
import { ManageListingDetail, SellItemDetail } from './market-item-detail'
import { MarketSceneStage } from './market-scene-stage'
import { useMyStore } from './use-market'

type StoreTab = 'manage' | 'available'

export function MyStoreScreen() {
  const game = useContext(GamePlayerContext)
  if (!game) return null
  return <MyStoreContent game={game} />
}

function MyStoreContent({ game }: { game: GamePlayer }) {
  const navigate = useNavigate()
  const location = indoorLocations.market
  const { listings, maxListings, loadError, reload, pending, sell, remove } =
    useMyStore(game)
  const [tab, setTab] = useState<StoreTab>('available')
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null)
  const [selectedListingId, setSelectedListingId] = useState<string | null>(
    null,
  )
  const [failedImage, setFailedImage] = useState(false)
  const [imageAttempt, retryImage] = useState(0)

  const tradableEntries = game.player.inventory.filter(isTradableInventoryEntry)
  const selectedEntry = selectedEntryId
    ? tradableEntries.find(({ id }) => id === selectedEntryId)
    : undefined
  const selectedListing = selectedListingId
    ? listings?.find(({ id }) => id === selectedListingId)
    : undefined
  const blocked = Boolean(pending || selectedEntry || selectedListing)
  const hasListings = Boolean(listings && listings.length > 0)

  function renderManageContent() {
    if (loadError && !selectedListing) {
      return (
        <div className="space-y-2 px-4 py-4 text-center">
          <Text as="p" role="alert" variant="body-sm">
            Não foi possível carregar seus anúncios.
          </Text>
          <Button variant="outline" onClick={reload}>
            Tentar novamente
          </Button>
        </div>
      )
    }

    if (!listings) {
      return (
        <div role="status" aria-label="Carregando anúncios">
          <ActivityDots />
        </div>
      )
    }

    if (listings.length === 0) {
      return (
        <Text
          as="p"
          variant="body-sm"
          tone="secondary"
          className="px-4 py-5 text-center text-balance"
        >
          Você não possui itens à venda.
        </Text>
      )
    }

    return (
      <>
        <ActivityHint>
          {`Toque para gerenciar ${listings.length}/${maxListings}`}
        </ActivityHint>
        <ul
          role="list"
          className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain"
        >
          {listings.map((listing: MarketListing) => (
            <li key={listing.id} className="scene-item">
              <ListEntry
                icon={
                  <img
                    src={getItemImage(listing.item.image)}
                    alt=""
                    className="size-10 object-contain"
                  />
                }
                title={formatItemLabel(listing.item, 'x')}
                description={listing.item.description}
                action={<MarketPriceBadge price={listing.unitPrice} />}
                opensDialog
                buttonProps={{ disabled: blocked }}
                onClick={() => setSelectedListingId(listing.id)}
              />
            </li>
          ))}
        </ul>
      </>
    )
  }

  return (
    <section
      aria-label="Meu Comércio"
      className="scene-screen mx-auto max-w-lg"
    >
      <Tabs.Root
        className="scene-layout flex h-dvh flex-col overflow-clip pb-[calc(var(--player-navbar-height)+var(--player-navbar-bottom)+0.5rem)]"
        value={tab}
        onValueChange={(nextTab) => setTab(nextTab as StoreTab)}
      >
        <MarketSceneStage
          title="Meu Comércio"
          sceneImage={location.storeSceneImage}
          imageAttempt={imageAttempt}
          blocked={blocked}
          onImageError={() => setFailedImage(true)}
          onBack={() => void navigate('/game/city/market')}
        />

        <div className="relative mx-3 flex min-h-0 min-w-0 flex-1 flex-col gap-2">
          {failedImage && (
            <Button
              variant="outline"
              className="mt-2"
              onClick={() => {
                setFailedImage(false)
                retryImage(imageAttempt + 1)
              }}
            >
              Recarregar cenário
            </Button>
          )}

          <Tabs.List className="shrink-0" aria-label="Abas do meu comércio">
            <Tabs.Trigger disabled={blocked} value="manage">
              Gerenciar
            </Tabs.Trigger>
            <Tabs.Trigger disabled={blocked} value="available">
              Disponíveis
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content
            value="manage"
            className={
              hasListings ? 'scene-results' : 'min-h-0 flex-1 content-center'
            }
          >
            {renderManageContent()}
          </Tabs.Content>

          <Tabs.Content value="available" className="scene-results">
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <Panel className="space-y-3 p-3">
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                  <Text
                    as="h2"
                    id="store-available-items-title"
                    variant="label-mono"
                    tone="primary"
                  >
                    Itens
                  </Text>
                  <Text variant="body-sm">
                    {tradableEntries.length}{' '}
                    {tradableEntries.length === 1 ? 'item' : 'itens'}
                  </Text>
                </div>
                <SlotGrid labelledBy="store-available-items-title">
                  {tradableEntries.map((entry) => (
                    <li key={entry.id}>
                      <InventoryItemSlot
                        entry={entry}
                        onSelect={setSelectedEntryId}
                      />
                    </li>
                  ))}
                  {Array.from(
                    {
                      length: Math.max(
                        0,
                        game.player.inventoryCapacity - tradableEntries.length,
                      ),
                    },
                    (_, index) => (
                      <li key={index}>
                        <ItemSlot
                          label={`Espaço de item ${tradableEntries.length + index + 1} vazio`}
                        />
                      </li>
                    ),
                  )}
                </SlotGrid>
              </Panel>
            </div>
          </Tabs.Content>
        </div>
      </Tabs.Root>

      {selectedEntry && (
        <SellItemDetail
          key={selectedEntry.id}
          entry={selectedEntry}
          player={game.player}
          activeListingsCount={listings?.length ?? 0}
          maxListings={maxListings}
          pending={pending}
          onClose={() => setSelectedEntryId(null)}
          onSell={(quantity, unitPrice) =>
            sell(selectedEntry.id, quantity, unitPrice, () =>
              setSelectedEntryId(null),
            )
          }
        />
      )}

      {selectedListing && (
        <ManageListingDetail
          key={selectedListing.id}
          listing={selectedListing}
          player={game.player}
          pending={pending}
          onClose={() => setSelectedListingId(null)}
          onRemove={() =>
            remove(selectedListing.id, () => setSelectedListingId(null))
          }
        />
      )}
    </section>
  )
}
