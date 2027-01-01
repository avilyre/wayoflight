import { useState } from 'react'
import { getGameImage, getItemImage } from '@/shared/lib/game-images'
import { ActivityDots } from '@/shared/ui/activity-dots'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { ListEntry } from '@/shared/ui/list-entry'
import { Panel } from '@/shared/ui/panel'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { ActivityHint } from '../activity-hint'
import { ActivityOverlay } from '../feedback/activity-overlay'
import type { GamePlayer } from '../game-player'
import { CraftItemDetail } from './craft-item-detail'
import { categories, type CraftRecipe } from './crafting-api'
import { useCrafting } from './use-crafting'

type CategoryId = (typeof categories)[number][0]

export function CraftingSheet({
  game,
  onClose,
}: {
  game: GamePlayer
  onClose: () => void
}) {
  const { catalog, fresh, loadError, reload, constructing, craft } =
    useCrafting(game)
  const [tab, setTab] = useState<CategoryId>('equipment')
  const [selection, setSelection] = useState<{
    recipe: CraftRecipe
    trigger: HTMLButtonElement
  }>()
  const recipe =
    catalog?.recipes.find(({ id }) => id === selection?.recipe.id) ??
    selection?.recipe
  const blocked = Boolean(constructing || selection)

  return (
    <>
      <Tabs.Root
        value={tab}
        onValueChange={(nextTab) => setTab(nextTab as CategoryId)}
        className="contents"
      >
        <BottomSheet
          open
          size="expanded"
          title="Construção"
          onClose={onClose}
          dismissDisabled={Boolean(constructing)}
          contentKey={tab}
          icon={
            <Panel
              variant="muted"
              padded={false}
              className="grid size-12 shrink-0 place-items-center"
            >
              <img
                src={getGameImage('interface', 'craft-table')}
                alt=""
                className="size-10 object-contain"
              />
            </Panel>
          }
          tabs={
            <Tabs.List
              aria-label="Categorias de construção"
              className="[&>button]:basis-auto [&>button]:px-2"
            >
              {categories.map(([id, label]) => (
                <Tabs.Trigger key={id} disabled={blocked} value={id}>
                  {label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          }
        >
          <div className="mx-auto max-w-4xl p-3 sm:p-5">
            {loadError && !selection && (
              <div className="space-y-2 px-4 py-4 text-center">
                <Text as="p" role="alert" variant="body-sm">
                  Não foi possível carregar as receitas.
                </Text>
                <Button variant="outline" onClick={reload}>
                  Tentar novamente
                </Button>
              </div>
            )}
            {!catalog && !loadError && (
              <div
                role="status"
                aria-label="Carregando receitas"
                className="py-6"
              >
                <ActivityDots />
              </div>
            )}
            {catalog &&
              categories.map(([id]) => {
                const recipes = catalog.recipes.filter(
                  (entry) => entry.category === id,
                )
                return (
                  <Tabs.Content key={id} value={id} className="space-y-2">
                    {recipes.length === 0 ? (
                      <Text
                        as="p"
                        variant="body-sm"
                        tone="secondary"
                        className="px-4 py-5 text-center text-balance"
                      >
                        Nenhuma receita disponível nesta categoria.
                      </Text>
                    ) : (
                      <>
                        <ActivityHint>Toque para construir</ActivityHint>
                        <ul className="space-y-2" role="list">
                          {recipes.map((entry) => (
                            <li key={entry.id}>
                              <ListEntry
                                title={entry.item.name}
                                description={entry.item.description}
                                opensDialog
                                buttonProps={{ disabled: blocked }}
                                icon={
                                  <img
                                    src={getItemImage(entry.item.image)}
                                    alt=""
                                    className="size-10 object-contain"
                                  />
                                }
                                onClick={(event) =>
                                  setSelection({
                                    recipe: entry,
                                    trigger: event.currentTarget,
                                  })
                                }
                              />
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </Tabs.Content>
                )
              })}
          </div>
        </BottomSheet>
      </Tabs.Root>
      {selection && recipe && (
        <CraftItemDetail
          key={recipe.id}
          recipe={recipe}
          player={game.player}
          fresh={fresh}
          pending={Boolean(constructing)}
          onClose={() => setSelection(undefined)}
          onCraft={(quantity) =>
            void craft(
              recipe,
              quantity,
              () => setSelection(undefined),
              selection.trigger,
            )
          }
        />
      )}
      {constructing && (
        <ActivityOverlay
          subtitle="Construindo"
          heading={constructing.item.name}
          image={getGameImage('interface', 'craft-table')}
          imageAlt="Construção"
          statusLabel="Construindo item"
        />
      )}
    </>
  )
}
