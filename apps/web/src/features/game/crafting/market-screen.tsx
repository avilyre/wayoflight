import { useContext, useState } from 'react'
import { useNavigate } from 'react-router'
import { getItemImage, resolveGameImage } from '@/shared/lib/game-images'
import { ActivityDots } from '@/shared/ui/activity-dots'
import { Button } from '@/shared/ui/button'
import { ListEntry } from '@/shared/ui/list-entry'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { indoorLocations } from '../city-content'
import { ActivityOverlay } from '../feedback/activity-overlay'
import { GamePlayerContext, type GamePlayer } from '../game-player'
import { CraftItemDetail } from './craft-item-detail'
import { categories, type CraftRecipe } from './crafting-api'
import { MarketSceneStage } from './market-scene-stage'
import { useCrafting } from './use-crafting'

type CategoryId = (typeof categories)[number][0]

function itemArtwork(image: string) {
  return (
    <img src={getItemImage(image)} alt="" className="size-10 object-contain" />
  )
}

function ActivityHint({ children }: { children: string }) {
  return (
    <Text
      as="p"
      variant="body-sm"
      tone="secondary"
      className="mb-1.5 text-center text-balance"
    >
      {children}
    </Text>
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
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>()
  const [detailSelection, setDetailSelection] = useState<{
    recipeId: string
    trigger: HTMLButtonElement
  }>()
  const [failedImage, setFailedImage] = useState(false)
  const [imageAttempt, retryImage] = useState(0)

  const tabRecipes =
    catalog?.recipes.filter((entry) => entry.category === tab) ?? []
  const selectedRecipe = tabRecipes.find(({ id }) => id === selectedRecipeId)
  const detailRecipe = catalog?.recipes.find(
    ({ id }) => id === detailSelection?.recipeId,
  )
  const blocked = Boolean(constructing || detailSelection)

  function handleTabChange(nextTab: string) {
    setTab(nextTab as CategoryId)
    setSelectedRecipeId(undefined)
  }

  function handleShelfSelect(recipe: CraftRecipe) {
    setSelectedRecipeId((current) =>
      current === recipe.id ? undefined : recipe.id,
    )
  }

  function closeDetail() {
    const trigger = detailSelection?.trigger
    setDetailSelection(undefined)
    if (trigger) requestAnimationFrame(() => trigger.focus())
  }

  return (
    <section
      aria-label={location.title}
      className="exploration mx-auto max-w-lg"
    >
      <Tabs.Root
        className="exploration-layout flex h-dvh flex-col overflow-clip pb-[calc(var(--player-navbar-height)+var(--player-navbar-bottom)+0.5rem)]"
        value={tab}
        onValueChange={handleTabChange}
      >
        <MarketSceneStage
          title={location.title}
          sceneImage={location.sceneImage}
          imageAttempt={imageAttempt}
          tab={tab}
          recipes={tabRecipes}
          selectedRecipeId={selectedRecipe?.id}
          blocked={blocked}
          onImageError={() => setFailedImage(true)}
          onBack={() => void navigate('/game/city')}
          onSelectRecipe={handleShelfSelect}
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

          {categories.map(([id]) => {
            const isActive = id === tab
            const hasResult = isActive && Boolean(selectedRecipe)
            return (
              <Tabs.Content
                key={id}
                value={id}
                className={
                  hasResult
                    ? 'exploration-results'
                    : 'min-h-0 flex-1 content-center'
                }
              >
                {loadError && !detailSelection ? (
                  <div className="space-y-2 px-4 py-4 text-center">
                    <Text as="p" role="alert" variant="body-sm">
                      Não foi possível carregar as receitas.
                    </Text>
                    <Button variant="outline" onClick={reload}>
                      Tentar novamente
                    </Button>
                  </div>
                ) : !catalog ? (
                  <div role="status" aria-label="Carregando receitas">
                    <ActivityDots />
                  </div>
                ) : selectedRecipe && isActive ? (
                  <>
                    <ActivityHint>Toque para construir</ActivityHint>
                    <ul
                      role="list"
                      aria-live="polite"
                      className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain"
                    >
                      <li
                        key={selectedRecipe.id}
                        className="exploration-resource"
                      >
                        <ListEntry
                          icon={itemArtwork(selectedRecipe.item.image)}
                          title={selectedRecipe.item.name}
                          description={selectedRecipe.item.description}
                          opensDialog
                          buttonProps={{ disabled: blocked }}
                          onClick={(event) =>
                            setDetailSelection({
                              recipeId: selectedRecipe.id,
                              trigger: event.currentTarget,
                            })
                          }
                        />
                      </li>
                    </ul>
                  </>
                ) : (
                  <Text
                    as="p"
                    variant="body-sm"
                    tone="secondary"
                    className="px-4 py-5 text-center text-balance"
                  >
                    {tabRecipes.length
                      ? 'Toque em um item na bancada para ver os detalhes.'
                      : 'Nenhuma receita disponível nesta categoria.'}
                  </Text>
                )}
              </Tabs.Content>
            )
          })}
        </div>
      </Tabs.Root>

      {detailSelection && detailRecipe && (
        <CraftItemDetail
          key={detailRecipe.id}
          recipe={detailRecipe}
          player={game.player}
          fresh={fresh}
          pending={Boolean(constructing)}
          onClose={closeDetail}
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
