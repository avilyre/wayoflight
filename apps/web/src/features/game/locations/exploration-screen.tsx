import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useContext, useEffect, useState } from 'react'
import { Button } from '@/shared/ui/button'
import { BackButton } from '@/shared/ui/back-button'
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
import type { ExplorationArea, OutdoorLocation } from './location-api'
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

const pointClass = 'absolute size-11 -translate-x-1/2 -translate-y-1/2'

export function ExplorationScreen({
  area,
  location,
  exploration,
}: {
  area: ExplorationArea
  location: OutdoorLocation
  exploration: ReturnType<typeof useExploration>
}) {
  const combat = useContext(CombatContext)
  const game = useContext(GamePlayerContext)
  const [tab, setTab] = useState('resources')
  const [selection, setSelection] = useState<{
    areaId: string
    resourceId: string
  }>()
  const [trigger, setTrigger] = useState<HTMLButtonElement>()
  const [failedArea, setFailedArea] = useState<string>()
  const failedImage = failedArea === area.id
  const [imageAttempt, retryImage] = useState(0)
  const [stopping, setStopping] = useState(false)
  const resource =
    selection?.areaId === area.id
      ? location.resources.find(({ id }) => id === selection.resourceId)
      : undefined
  const back = area.connections.find(({ direction }) => direction === 'back')
  const blocked =
    exploration.pending ||
    Boolean(combat?.overlayActive || trigger || exploration.position.gathering)
  const invasion = tab === 'invasion'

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
    if (
      await exploration.move(
        connectionId ? 'move' : 'exit',
        location.id,
        connectionId,
      )
    )
      setSelection(undefined)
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
        onValueChange={(value) => {
          setTab(value)
          setSelection(undefined)
        }}
      >
        <div
          key={area.id}
          className="exploration-scene relative isolate aspect-[4/5] shrink-0 bg-[var(--background)]"
        >
          <img
            key={imageAttempt}
            src={resolveGameImage(area.image)}
            alt=""
            onError={() => setFailedArea(area.id)}
            className="absolute inset-0 -z-20 size-full object-cover"
          />
          <div className="exploration-scrim pointer-events-none absolute inset-0 -z-10" />
          <header className="relative px-14 pt-[max(2rem,env(safe-area-inset-top)+0.75rem)] text-center">
            <div className="absolute left-3 [&_button]:size-11">
              <BackButton
                disabled={blocked}
                onBack={() => void navigate(back?.id)}
              />
            </div>
            <Text as="h1" variant="headline-lg" className="uppercase">
              {location.name}
            </Text>
            <Text as="p" variant="body-sm">
              {area.name}
            </Text>
          </header>
          {!failedImage &&
            !invasion &&
            area.resourcePoints.map((point) => {
              const entry = location.resources.find(
                ({ id }) => id === point.resourceId,
              )
              if (!entry) return null
              const selected = resource?.id === entry.id
              return (
                <Button
                  key={point.id}
                  size="icon-lg"
                  variant="ghost"
                  className={pointClass}
                  style={{
                    left: point.x * 100 + '%',
                    top: point.y * 100 + '%',
                  }}
                  disabled={blocked}
                  aria-label={entry.name}
                  aria-pressed={selected}
                  onClick={() =>
                    setSelection(
                      selected
                        ? undefined
                        : { areaId: area.id, resourceId: entry.id },
                    )
                  }
                >
                  <span
                    aria-hidden
                    className={
                      'size-6 rounded-full border border-[var(--gold-primary)] shadow-[var(--shadow-card)] ' +
                      (selected
                        ? 'bg-[var(--gold-primary)]/35'
                        : 'bg-[var(--background)]/60')
                    }
                  />
                  {selected && (
                    <span
                      aria-hidden
                      className={cn(
                        'pointer-events-none absolute bottom-full rounded-full border border-[var(--border-strong)] bg-[var(--panel-background)] px-3 py-1 text-xs whitespace-nowrap text-[var(--text-primary)]',
                        point.x < 0.25 && 'left-0',
                        point.x > 0.75 && 'right-0',
                      )}
                    >
                      {entry.name}
                    </span>
                  )}
                </Button>
              )
            })}
          {area.connections.map((connection) => {
            const target = location.areas.find(
              ({ id }) => id === connection.targetAreaId,
            )
            const Icon =
              connection.direction === 'back' ? ChevronLeft : ChevronRight
            return (
              <Button
                key={connection.id}
                size="icon-lg"
                variant="outline"
                className={pointClass}
                style={{
                  left: connection.x * 100 + '%',
                  top: connection.y * 100 + '%',
                }}
                disabled={blocked}
                aria-label={
                  (connection.direction === 'back'
                    ? 'Retornar para '
                    : 'Avançar para ') + target?.name
                }
                onClick={() => void navigate(connection.id)}
              >
                <Icon aria-hidden />
              </Button>
            )
          })}
          {invasion && (
            <Button
              size="icon-lg"
              variant="solid"
              className={pointClass + ' left-1/2 top-1/2'}
              aria-label="Buscar inimigo"
              disabled={blocked || !combat || !area.enemyIds.length}
              onClick={(event) =>
                combat?.start({
                  locationId: location.id,
                  areaId: area.id,
                  explorationRevision: exploration.position.revision,
                  sceneImage: area.image,
                  sceneName: area.name,
                  trigger: event.currentTarget,
                })
              }
            >
              <Search aria-hidden />
            </Button>
          )}
          {failedImage && (
            <Button
              variant="outline"
              className="absolute bottom-2 left-1/2 -translate-x-1/2"
              onClick={() => {
                setFailedArea(undefined)
                retryImage(imageAttempt + 1)
              }}
            >
              Recarregar cenário
            </Button>
          )}
        </div>
        <div className="relative mx-3 flex flex-1 flex-col gap-4">
          <Tabs.List aria-label="Atividades do local">
            <Tabs.Trigger disabled={blocked} value="resources">
              Recursos
            </Tabs.Trigger>
            <Tabs.Trigger disabled={blocked} value="invasion">
              Invasão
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
            className={resource ? undefined : 'flex-1 content-center'}
          >
            {resource ? (
              <div className="space-y-4">
                <ListEntry
                  icon={artwork(resource.image)}
                  title={resource.name}
                  description={resource.description}
                />
                <Button
                  className="w-full"
                  disabled={blocked}
                  onClick={(event) => setTrigger(event.currentTarget)}
                >
                  Coletar
                </Button>
              </div>
            ) : (
              <Text
                as="p"
                variant="body-sm"
                tone="secondary"
                className="px-4 py-5 text-center text-balance"
              >
                Toque em um indicador para ver o recurso.
              </Text>
            )}
          </Tabs.Content>
          <Tabs.Content value="invasion">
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
      {resource && trigger && (
        <ResourceCollectionModal
          locationId={location.id}
          areaId={area.id}
          explorationRevision={exploration.position.revision}
          resource={resource}
          trigger={trigger}
          onClose={() => {
            setTrigger(undefined)
            requestAnimationFrame(() => trigger.focus())
          }}
        />
      )}
    </section>
  )
}
