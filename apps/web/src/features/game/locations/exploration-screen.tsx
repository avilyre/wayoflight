import { ChevronUp, ChevronDown, Search } from 'lucide-react'
import {
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEventHandler,
} from 'react'
import { Button } from '@/shared/ui/button'
import { ListEntry } from '@/shared/ui/list-entry'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { cn } from '@/shared/lib/cn'
import { resolveGameImage } from '@/shared/lib/game-images'
import { CombatContext } from '../combat/combat-context'
import { GamePlayerContext } from '../game-player'
import { gatheringApi } from './gathering-api'
import { showGatheringError } from './gathering-feedback'
import { ResourceCollectionModal } from './resource-collection-modal'
import type {
  LocationResource,
  ExplorationArea,
  OutdoorLocation,
} from './location-api'
import type { useExploration } from './use-exploration'

function artwork(image: string) {
  return (
    <img
      src={resolveGameImage(image)}
      alt=""
      className="size-10 object-contain"
    />
  )
}

function SceneSearch({
  hunting,
  disabled,
  onClick,
}: {
  hunting: boolean
  disabled: boolean
  onClick: MouseEventHandler<HTMLButtonElement>
}) {
  return (
    <Button
      size="icon-lg"
      variant="outline"
      className="absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 border-[var(--gold-primary)] bg-[var(--background)]/75 text-[var(--gold-primary)] shadow-[var(--shadow-card)]"
      aria-label={hunting ? 'Buscar inimigo' : 'Buscar recursos'}
      disabled={disabled}
      onClick={onClick}
    >
      <Search aria-hidden />
    </Button>
  )
}

const directions = {
  forward: {
    Icon: ChevronUp,
    position: 'top-full mt-2',
    label: 'Avançar para ',
  },
  back: { Icon: ChevronDown, position: 'bottom-4', label: 'Retornar para ' },
}

function SceneMovement({
  direction,
  destination,
  disabled,
  onClick,
}: {
  direction: keyof typeof directions
  destination?: string
  disabled: boolean
  onClick: () => void
}) {
  const { Icon, position, label } = directions[direction]
  return (
    <Button
      size="icon-lg"
      variant="outline"
      className={cn('absolute left-1/2 size-11 -translate-x-1/2', position)}
      disabled={disabled}
      aria-label={destination ? label + destination : 'Voltar aos arredores'}
      onClick={onClick}
    >
      <Icon aria-hidden />
    </Button>
  )
}

interface ExplorationProps {
  area: ExplorationArea
  location: OutdoorLocation
  exploration: ReturnType<typeof useExploration>
}

export function ExplorationScreen(props: ExplorationProps) {
  const [tab, setTab] = useState('resources')
  return (
    <OutdoorScene key={props.area.id} {...props} tab={tab} setTab={setTab} />
  )
}

function OutdoorScene({
  area,
  location,
  exploration,
  tab,
  setTab,
}: ExplorationProps & {
  tab: string
  setTab: (value: string) => void
}) {
  const combat = useContext(CombatContext)
  const game = useContext(GamePlayerContext)
  const [selection, setSelection] = useState<{
    resource: LocationResource
    trigger: HTMLButtonElement
  }>()
  const [visibleCount, setVisibleCount] = useState(0)
  const results = useRef<HTMLUListElement>(null)
  const resources = area.resourcePoints.flatMap(
    ({ resourceId }) =>
      location.resources.find(({ id }) => id === resourceId) ?? [],
  )
  useEffect(() => {
    if (!visibleCount || visibleCount >= resources.length) return
    const timer = window.setTimeout(
      () => setVisibleCount((count) => count + 1),
      200,
    )
    return () => window.clearTimeout(timer)
  }, [visibleCount, resources.length])

  function searchResources() {
    if (visibleCount) {
      results.current?.scrollIntoView({ block: 'nearest' })
      return
    }
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    setVisibleCount(reduced ? resources.length : 1)
  }

  const [failedImage, setFailedImage] = useState(false)
  const [imageAttempt, retryImage] = useState(0)
  const [stopping, setStopping] = useState(false)
  const forward = area.connections.find(
    ({ direction }) => direction === 'forward',
  )
  const back = area.connections.find(({ direction }) => direction === 'back')
  const blocked =
    exploration.pending ||
    Boolean(
      combat?.overlayActive || selection || exploration.position.gathering,
    )
  const hunting = tab === 'hunting'

  useEffect(() => {
    for (const connection of area.connections) {
      const neighbor = location.areas.find(
        ({ id }) => id === connection.targetAreaId,
      )
      const src = neighbor && resolveGameImage(neighbor.image)
      if (src) new Image().src = src
    }
  }, [area, location.areas])

  const expiresAt = exploration.position.gathering?.expiresAt
  const refresh = exploration.refresh
  useEffect(() => {
    if (!expiresAt) return
    const timer = window.setTimeout(
      () => void refresh().catch(() => undefined),
      Math.max(0, Date.parse(expiresAt) - Date.now()) + 500,
    )
    return () => window.clearTimeout(timer)
  }, [expiresAt, refresh])

  async function navigate(connectionId?: string) {
    await exploration.move(
      connectionId ? 'move' : 'exit',
      location.id,
      connectionId,
    )
  }

  async function stopGathering() {
    const batch = exploration.position.gathering
    if (!batch || stopping) return
    setStopping(true)
    try {
      const result = await gatheringApi.stop(batch.id)
      game?.applyCharacter(result.character)
    } catch (error) {
      showGatheringError(error)
    } finally {
      await exploration.refresh().catch(() => undefined)
      setStopping(false)
    }
  }

  return (
    <section aria-label={location.name} className="mx-auto max-w-lg">
      <Tabs.Root
        className="flex min-h-svh flex-col pb-[calc(var(--player-navbar-height)+var(--player-navbar-bottom)+1rem)]"
        value={tab}
        onValueChange={setTab}
      >
        <div className="exploration-scene relative isolate aspect-[4/5] max-h-[max(23rem,51svh)] shrink-0 bg-[var(--background)]">
          <img
            key={imageAttempt}
            src={resolveGameImage(area.image)}
            alt=""
            onError={() => setFailedImage(true)}
            className="absolute inset-0 -z-20 size-full object-cover"
          />
          <div className="exploration-scrim pointer-events-none absolute inset-0 -z-10" />
          <header className="relative px-3 pt-[max(2rem,env(safe-area-inset-top)+0.75rem)] text-center">
            <Text as="h1" variant="headline-lg" className="uppercase">
              {location.name}
            </Text>
            <Text as="p" variant="body-sm">
              {area.name}
            </Text>
            {forward && (
              <SceneMovement
                direction="forward"
                destination={
                  location.areas.find(({ id }) => id === forward.targetAreaId)
                    ?.name
                }
                disabled={blocked}
                onClick={() => void navigate(forward.id)}
              />
            )}
          </header>
          <SceneMovement
            direction="back"
            destination={
              location.areas.find(({ id }) => id === back?.targetAreaId)?.name
            }
            disabled={blocked}
            onClick={() => void navigate(back?.id)}
          />
          <SceneSearch
            hunting={hunting}
            disabled={
              blocked ||
              (hunting ? !combat || !area.enemyIds.length : !resources.length)
            }
            onClick={
              !hunting
                ? searchResources
                : (event) =>
                    combat?.start({
                      locationId: location.id,
                      areaId: area.id,
                      explorationRevision: exploration.position.revision,
                      sceneImage: area.image,
                      sceneName: area.name,
                      trigger: event.currentTarget,
                    })
            }
          />
        </div>
        <div className="relative mx-3 flex flex-1 flex-col gap-4">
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
          <Tabs.List aria-label="Atividades do local">
            <Tabs.Trigger disabled={blocked} value="resources">
              Recursos
            </Tabs.Trigger>
            <Tabs.Trigger disabled={blocked} value="hunting">
              Caçada
            </Tabs.Trigger>
          </Tabs.List>
          {exploration.position.gathering && (
            <Button
              variant="outline"
              loading={stopping}
              className="w-full"
              onClick={() => void stopGathering()}
            >
              Encerrar coleta anterior
            </Button>
          )}
          <Tabs.Content
            value="resources"
            className={visibleCount ? undefined : 'flex-1 content-center'}
          >
            {visibleCount ? (
              <ul
                ref={results}
                role="list"
                aria-live="polite"
                className="space-y-2 scroll-mb-[calc(var(--player-navbar-height)+var(--player-navbar-bottom)+1rem)]"
              >
                {resources.slice(0, visibleCount).map((resource) => (
                  <li key={resource.id}>
                    <ListEntry
                      icon={artwork(resource.image)}
                      title={resource.name}
                      description={resource.description}
                      opensDialog
                      buttonProps={{ disabled: blocked }}
                      onClick={(event) =>
                        setSelection({ resource, trigger: event.currentTarget })
                      }
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <Text
                as="p"
                variant="body-sm"
                tone="secondary"
                className="px-4 py-5 text-center text-balance"
              >
                {resources.length
                  ? 'Toque na lupa para buscar recursos.'
                  : 'Nenhum recurso disponível nesta área.'}
              </Text>
            )}
          </Tabs.Content>
          <Tabs.Content value="hunting">
            <Text
              as="p"
              variant="body-sm"
              tone="secondary"
              className="mb-3 text-center text-balance"
            >
              Toque na lupa para enfrentar um dos inimigos abaixo ao acaso.
            </Text>
            <ul role="list" className="space-y-2">
              {area.enemyIds.map((id) => {
                const enemy = location.enemies.find((entry) => entry.id === id)
                return (
                  enemy && (
                    <li key={id}>
                      <ListEntry
                        icon={artwork(enemy.image)}
                        title={enemy.name}
                        description={enemy.description}
                      />
                    </li>
                  )
                )
              })}
            </ul>
          </Tabs.Content>
        </div>
      </Tabs.Root>
      {selection && (
        <ResourceCollectionModal
          locationId={location.id}
          areaId={area.id}
          explorationRevision={exploration.position.revision}
          resource={selection.resource}
          trigger={selection.trigger}
          onClose={() => {
            setSelection(undefined)
            requestAnimationFrame(() => selection.trigger.focus())
          }}
        />
      )}
    </section>
  )
}
