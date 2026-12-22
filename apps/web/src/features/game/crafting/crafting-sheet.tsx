import { useState } from 'react'
import { getItemImage, resolveGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { ListEntry } from '@/shared/ui/list-entry'
import { Panel } from '@/shared/ui/panel'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import type { LocationArtwork } from '../city-content'
import { ActivityOverlay } from '../feedback/activity-overlay'
import type { GamePlayer } from '../game-player'
import { CraftItemDetail } from './craft-item-detail'
import { categories, type CraftRecipe } from './crafting-api'
import { useCrafting } from './use-crafting'

export function CraftingSheet({
  game,
  location,
  onClose,
}: {
  game: GamePlayer
  location: LocationArtwork
  onClose: () => void
}) {
  const { catalog, fresh, loadError, reload, constructing, craft } =
    useCrafting(game)
  const [tab, setTab] = useState('equipment')
  const [selection, setSelection] = useState<{
    recipe: CraftRecipe
    trigger: HTMLElement
  }>()
  const recipe =
    catalog?.recipes.find(({ id }) => id === selection?.recipe.id) ??
    selection?.recipe

  return (
    <>
      <Tabs.Root value={tab} onValueChange={setTab} className="contents">
        <BottomSheet
          open
          size="expanded"
          title={location.title}
          eyebrow="Construção"
          onClose={onClose}
          contentKey={tab}
          icon={
            location.icon && (
              <Panel
                variant="muted"
                padded={false}
                className="grid size-12 shrink-0 place-items-center"
              >
                <img
                  src={resolveGameImage(location.icon)}
                  alt=""
                  className="size-10 object-contain"
                />
              </Panel>
            )
          }
          tabs={
            <Tabs.List
              aria-label="Categorias de construção"
              className="[&>button]:basis-auto [&>button]:px-2"
            >
              {categories.map(([id, label]) => (
                <Tabs.Trigger key={id} value={id}>
                  {label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
          }
        >
          <div className="mx-auto max-w-4xl p-3 sm:p-5">
            {loadError && !selection && (
              <div className="space-y-2">
                <Text as="p" role="alert" variant="body-sm">
                  Não foi possível carregar as receitas.
                </Text>
                <Button variant="outline" onClick={reload}>
                  Tentar novamente
                </Button>
              </div>
            )}
            {!catalog && !loadError && (
              <Text as="p" role="status" variant="body-sm">
                Carregando receitas…
              </Text>
            )}
            {catalog &&
              categories.map(([id]) => (
                <Tabs.Content key={id} value={id}>
                  <ul className="space-y-2" role="list">
                    {catalog.recipes
                      .filter((entry) => entry.category === id)
                      .map((entry) => (
                        <li key={entry.id}>
                          <ListEntry
                            title={entry.item.name}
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
                </Tabs.Content>
              ))}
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
          image={resolveGameImage(location.image)}
          imageAlt={location.title}
          statusLabel="Construindo item"
        />
      )}
    </>
  )
}
