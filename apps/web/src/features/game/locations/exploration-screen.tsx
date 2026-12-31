import { useContext, useEffect, useState, type RefObject } from 'react'
import { resolveGameImage } from '@/shared/lib/game-images'
import { ActivityDots } from '@/shared/ui/activity-dots'
import { Button } from '@/shared/ui/button'
import { ListEntry } from '@/shared/ui/list-entry'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { CombatContext } from '../combat/combat-context'
import { GamePlayerContext } from '../game-player'
import { ExplorationSceneStage } from './exploration-scene-stage'
import { gatheringApi } from './gathering-api'
import { showGatheringError } from './gathering-feedback'
import type {
  ExplorationArea,
  LocationEnemy,
  LocationResource,
  OutdoorLocation,
} from './location-api'
import { ResourceCollectionModal } from './resource-collection-modal'
import type { useExploration } from './use-exploration'
import { useResourceSearch } from './use-resource-search'

function artwork(image: string) {
  return (
    <img
      src={resolveGameImage(image)}
      alt=""
      className="size-10 object-contain"
    />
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

function ResourcesPanel({
  resources,
  visibleCount,
  searching,
  blocked,
  resultsRef,
  onSelect,
}: {
  resources: readonly LocationResource[]
  visibleCount: number | undefined
  searching: boolean
  blocked: boolean
  resultsRef: RefObject<HTMLUListElement | null>
  onSelect: (resource: LocationResource, trigger: HTMLButtonElement) => void
}) {
  return (
    <Tabs.Content
      value="resources"
      className={
        visibleCount ? 'exploration-results' : 'min-h-0 flex-1 content-center'
      }
    >
      {visibleCount ? (
        <>
          <ActivityHint>Toque para coletar</ActivityHint>
          <ul
            ref={resultsRef}
            role="list"
            aria-live="polite"
            className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain"
          >
            {resources.slice(0, visibleCount).map((resource) => (
              <li key={resource.id} className="exploration-resource">
                <ListEntry
                  icon={artwork(resource.image)}
                  title={resource.name}
                  description={resource.description}
                  opensDialog
                  buttonProps={{ disabled: blocked }}
                  onClick={(event) => onSelect(resource, event.currentTarget)}
                />
              </li>
            ))}
          </ul>
        </>
      ) : searching ? (
        <div role="status" aria-label="Procurando recursos">
          <ActivityDots />
        </div>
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
  )
}

function HuntingPanel({ enemies }: { enemies: readonly LocationEnemy[] }) {
  return (
    <Tabs.Content value="hunting" className="exploration-results">
      <ActivityHint>Toque na lupa para procurar</ActivityHint>
      <ul
        role="list"
        className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain"
      >
        {enemies.map((enemy) => (
          <li key={enemy.id}>
            <ListEntry
              icon={artwork(enemy.image)}
              title={enemy.name}
              description={enemy.description}
            />
          </li>
        ))}
      </ul>
    </Tabs.Content>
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
  const [failedImage, setFailedImage] = useState(false)
  const [imageAttempt, retryImage] = useState(0)
  const [stopping, setStopping] = useState(false)

  const resources = area.resourceIds.flatMap(
    (resourceId) =>
      location.resources.find(({ id }) => id === resourceId) ?? [],
  )
  const enemies = area.enemyIds.flatMap(
    (enemyId) => location.enemies.find(({ id }) => id === enemyId) ?? [],
  )
  const { visibleCount, searching, resultsRef, search } = useResourceSearch(
    resources.length,
  )

  const blocked =
    exploration.pending ||
    Boolean(
      combat?.overlayActive || selection || exploration.position.gathering,
    )
  const hunting = tab === 'hunting'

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
    <section
      aria-label={location.name}
      className="exploration mx-auto max-w-lg"
    >
      <Tabs.Root
        className="exploration-layout flex h-dvh flex-col overflow-clip pb-[calc(var(--player-navbar-height)+var(--player-navbar-bottom)+0.5rem)]"
        value={tab}
        onValueChange={setTab}
      >
        <ExplorationSceneStage
          area={area}
          location={location}
          imageAttempt={imageAttempt}
          hunting={hunting}
          searching={!hunting && searching}
          blocked={blocked}
          searchDisabled={
            blocked ||
            (hunting ? !combat || !enemies.length : !resources.length)
          }
          onImageError={() => setFailedImage(true)}
          onNavigate={(connectionId) => void navigate(connectionId)}
          onSearch={
            !hunting
              ? search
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
          <Tabs.List className="shrink-0" aria-label="Atividades do local">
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
              loadingLabel="Encerrando coleta anterior"
              className="w-full"
              onClick={() => void stopGathering()}
            >
              Encerrar coleta anterior
            </Button>
          )}
          <ResourcesPanel
            resources={resources}
            visibleCount={visibleCount}
            searching={searching}
            blocked={blocked}
            resultsRef={resultsRef}
            onSelect={(resource, trigger) =>
              setSelection({ resource, trigger })
            }
          />
          <HuntingPanel enemies={enemies} />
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
