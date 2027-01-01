import { useContext, useState } from 'react'
import { useNavigate } from 'react-router'
import { getItemImage, resolveGameImage } from '@/shared/lib/game-images'
import { ActivityDots } from '@/shared/ui/activity-dots'
import { Button } from '@/shared/ui/button'
import { ListEntry } from '@/shared/ui/list-entry'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { ActivityHint } from '../activity-hint'
import { indoorLocations } from '../city-content'
import { ActivityOverlay } from '../feedback/activity-overlay'
import { GamePlayerContext, type GamePlayer } from '../game-player'
import { CraftItemDetail } from './craft-item-detail'
import { categories, type CraftCatalog, type CraftRecipe } from './crafting-api'
import { MarketSceneStage } from './market-scene-stage'
import { useCrafting } from './use-crafting'

type CategoryId = (typeof categories)[number][0]

function itemArtwork(image: string) {
  return (
    <img src={getItemImage(image)} alt="" className="size-10 object-contain" />
  )
}

function RecipeCategoryPanel({
  categoryId,
  catalog,
  loadError,
  hasDetailOpen,
  blocked,
  onReload,
  onSelect,
}: {
  categoryId: CategoryId
  catalog: CraftCatalog | undefined
  loadError: boolean
  hasDetailOpen: boolean
  blocked: boolean
  onReload: () => void
  onSelect: (recipe: CraftRecipe, trigger: HTMLButtonElement) => void
}) {
  const recipes =
    catalog?.recipes.filter((entry) => entry.category === categoryId) ?? []
  const hasItems = Boolean(catalog && recipes.length > 0)

  function renderContent() {
    if (loadError && !hasDetailOpen) {
      return (
        <div className="space-y-2 px-4 py-4 text-center">
          <Text as="p" role="alert" variant="body-sm">
            Não foi possível carregar as receitas.
          </Text>
          <Button variant="outline" onClick={onReload}>
            Tentar novamente
          </Button>
        </div>
      )
    }

    if (!catalog) {
      return (
        <div role="status" aria-label="Carregando receitas">
          <ActivityDots />
        </div>
      )
    }

    if (recipes.length === 0) {
      return (
        <Text
          as="p"
          variant="body-sm"
          tone="secondary"
          className="px-4 py-5 text-center text-balance"
        >
          Nenhuma receita disponível nesta categoria.
        </Text>
      )
    }

    return (
      <>
        <ActivityHint>Toque para construir</ActivityHint>
        <ul
          role="list"
          className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain"
        >
          {recipes.map((recipe) => (
            <li key={recipe.id} className="scene-item">
              <ListEntry
                icon={itemArtwork(recipe.item.image)}
                title={recipe.item.name}
                description={recipe.item.description}
                opensDialog
                buttonProps={{ disabled: blocked }}
                onClick={(event) => onSelect(recipe, event.currentTarget)}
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
  const { catalog, fresh, loadError, reload, constructing, craft } =
    useCrafting(game)
  const [tab, setTab] = useState<CategoryId>('equipment')
  const [detailSelection, setDetailSelection] = useState<{
    recipe: CraftRecipe
    trigger: HTMLButtonElement
  }>()
  const [failedImage, setFailedImage] = useState(false)
  const [imageAttempt, retryImage] = useState(0)

  const detailRecipe =
    catalog?.recipes.find(({ id }) => id === detailSelection?.recipe.id) ??
    detailSelection?.recipe
  const blocked = Boolean(constructing || detailSelection)

  return (
    <section
      aria-label={location.title}
      className="scene-screen mx-auto max-w-lg"
    >
      <Tabs.Root
        className="scene-layout flex h-dvh flex-col overflow-clip pb-[calc(var(--player-navbar-height)+var(--player-navbar-bottom)+0.5rem)]"
        value={tab}
        onValueChange={(nextTab) => setTab(nextTab as CategoryId)}
      >
        <MarketSceneStage
          title={location.title}
          sceneImage={location.sceneImage}
          imageAttempt={imageAttempt}
          blocked={blocked}
          onImageError={() => setFailedImage(true)}
          onBack={() => void navigate('/game/city')}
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
            aria-label="Categorias de construção"
          >
            {categories.map(([id, label]) => (
              <Tabs.Trigger key={id} disabled={blocked} value={id}>
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>

          {categories.map(([id]) => (
            <RecipeCategoryPanel
              key={id}
              categoryId={id}
              catalog={catalog}
              loadError={loadError}
              hasDetailOpen={Boolean(detailSelection)}
              blocked={blocked}
              onReload={reload}
              onSelect={(recipe, trigger) =>
                setDetailSelection({ recipe, trigger })
              }
            />
          ))}
        </div>
      </Tabs.Root>

      {detailSelection && detailRecipe && (
        <CraftItemDetail
          key={detailRecipe.id}
          recipe={detailRecipe}
          player={game.player}
          fresh={fresh}
          pending={Boolean(constructing)}
          onClose={() => setDetailSelection(undefined)}
          onCraft={(quantity) =>
            void craft(
              detailRecipe,
              quantity,
              () => setDetailSelection(undefined),
              detailSelection.trigger,
            )
          }
        />
      )}

      {constructing && (
        <ActivityOverlay
          subtitle="Construindo"
          heading={constructing.item.name}
          image={resolveGameImage(location.sceneImage)}
          imageAlt={location.title}
          statusLabel="Construindo item"
        />
      )}
    </section>
  )
}
