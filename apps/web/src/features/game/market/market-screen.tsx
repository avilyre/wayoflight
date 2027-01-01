import { useContext, useState } from 'react'
import { useNavigate } from 'react-router'
import { getGameImage, getItemImage } from '@/shared/lib/game-images'
import { formatItemLabel } from '@/shared/lib/item-label'
import { ActivityDots } from '@/shared/ui/activity-dots'
import { Button } from '@/shared/ui/button'
import { ImageActionButton } from '@/shared/ui/image-action-button'
import { ListEntry } from '@/shared/ui/list-entry'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { ActivityHint } from '../activity-hint'
import { indoorLocations } from '../city-content'
import { GamePlayerContext, type GamePlayer } from '../game-player'
import { MarketPriceBadge } from './gold-price-input'
import {
  marketCategories,
  type MarketCategory,
  type MarketListing,
} from './market-api'
import { BuyListingDetail } from './market-item-detail'
import { MarketSceneStage } from './market-scene-stage'
import { usePublicMarket } from './use-market'

function itemArtwork(image: string) {
  return (
    <img src={getItemImage(image)} alt="" className="size-10 object-contain" />
  )
}

function MarketCategoryPanel({
  categoryId,
  listings,
  loadError,
  hasDetailOpen,
  blocked,
  onReload,
  onSelect,
}: {
  categoryId: MarketCategory
  listings: MarketListing[] | undefined
  loadError: boolean
  hasDetailOpen: boolean
  blocked: boolean
  onReload: () => void
  onSelect: (listing: MarketListing, trigger: HTMLButtonElement) => void
}) {
  const entries =
    listings?.filter((entry) => entry.category === categoryId) ?? []
  const hasItems = Boolean(listings && entries.length > 0)

  function renderContent() {
    if (loadError && !hasDetailOpen) {
      return (
        <div className="space-y-2 px-4 py-4 text-center">
          <Text as="p" role="alert" variant="body-sm">
            Não foi possível carregar os itens do mercado.
          </Text>
          <Button variant="outline" onClick={onReload}>
            Tentar novamente
          </Button>
        </div>
      )
    }

    if (!listings) {
      return (
        <div role="status" aria-label="Carregando mercado">
          <ActivityDots />
        </div>
      )
    }

    if (entries.length === 0) {
      return (
        <Text
          as="p"
          variant="body-sm"
          tone="secondary"
          className="px-4 py-5 text-center text-balance"
        >
          Nenhum item à venda nesta categoria.
        </Text>
      )
    }

    return (
      <>
        <ActivityHint>Toque para comprar</ActivityHint>
        <ul
          role="list"
          className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain"
        >
          {entries.map((listing) => (
            <li key={listing.id} className="scene-item">
              <ListEntry
                icon={itemArtwork(listing.item.image)}
                title={formatItemLabel(listing.item, 'x')}
                description={listing.item.description}
                action={<MarketPriceBadge price={listing.unitPrice} />}
                opensDialog
                buttonProps={{ disabled: blocked }}
                onClick={(event) => onSelect(listing, event.currentTarget)}
              />
            </li>
          ))}
        </ul>
      </>
    )
  }

  return (
    <Tabs.Content
      value={categoryId}
      className={hasItems ? 'scene-results' : 'min-h-0 flex-1 content-center'}
    >
      {renderContent()}
    </Tabs.Content>
  )
}

export function MarketScreen() {
  const game = useContext(GamePlayerContext)
  if (!game) return null
  return <MarketContent game={game} />
}

function MarketContent({ game }: { game: GamePlayer }) {
  const navigate = useNavigate()
  const location = indoorLocations.market
  const { listings, loadError, reload, pending, buy } = usePublicMarket(game)
  const [tab, setTab] = useState<MarketCategory>('equipment')
  const [detailSelection, setDetailSelection] = useState<{
    listing: MarketListing
    trigger: HTMLButtonElement
  }>()
  const [failedImage, setFailedImage] = useState(false)
  const [imageAttempt, retryImage] = useState(0)

  const detailListing =
    listings?.find(({ id }) => id === detailSelection?.listing.id) ??
    detailSelection?.listing
  const blocked = Boolean(pending || detailSelection)

  return (
    <section
      aria-label={location.title}
      className="scene-screen mx-auto max-w-lg"
    >
      <Tabs.Root
        className="scene-layout flex h-dvh flex-col overflow-clip pb-[calc(var(--player-navbar-height)+var(--player-navbar-bottom)+0.5rem)]"
        value={tab}
        onValueChange={(nextTab) => setTab(nextTab as MarketCategory)}
      >
        <MarketSceneStage
          title={location.title}
          sceneImage={location.sceneImage}
          imageAttempt={imageAttempt}
          blocked={blocked}
          onImageError={() => setFailedImage(true)}
          onBack={() => void navigate('/game/city')}
          bottomLeftAction={
            <ImageActionButton
              image={getGameImage('interface', 'store')}
              label="Meu Comércio"
              size="medium"
              disabled={blocked}
              onClick={() => void navigate('/game/city/market/store')}
            />
          }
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

          <Tabs.List
            className="shrink-0 [&>button]:basis-auto [&>button]:px-2"
            aria-label="Categorias do mercado"
          >
            {marketCategories.map(([id, label]) => (
              <Tabs.Trigger key={id} disabled={blocked} value={id}>
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          {marketCategories.map(([id]) => (
            <MarketCategoryPanel
              key={id}
              categoryId={id}
              listings={listings}
              loadError={loadError}
              hasDetailOpen={Boolean(detailSelection)}
              blocked={blocked}
              onReload={reload}
              onSelect={(listing, trigger) =>
                setDetailSelection({ listing, trigger })
              }
            />
          ))}
        </div>
      </Tabs.Root>

      {detailSelection && detailListing && (
        <BuyListingDetail
          key={detailListing.id}
          listing={detailListing}
          player={game.player}
          pending={pending}
          onClose={() => setDetailSelection(undefined)}
          onBuy={(quantity) =>
            buy(
              detailListing,
              quantity,
              () => setDetailSelection(undefined),
              detailSelection.trigger,
            )
          }
        />
      )}
    </section>
  )
}
