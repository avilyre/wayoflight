import { CombatContext } from '../combat/combat-context'
import { ResourceCollectionModal } from './resource-collection-modal'
import { useContext, useState } from 'react'
import { resolveGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { ListEntry } from '@/shared/ui/list-entry'
import { Panel } from '@/shared/ui/panel'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import type { LocationResource, OutdoorLocation } from './location-api'

function LocationList({
  entries,
  empty,
  onSelect,
}: {
  entries: readonly LocationResource[]
  empty: string
  onSelect?: (entry: LocationResource, trigger: HTMLButtonElement) => void
}) {
  if (!entries.length) {
    return (
      <Text variant="body-sm" tone="tertiary" className="py-8 text-center">
        {empty}
      </Text>
    )
  }

  return (
    <ul className="space-y-2" role="list">
      {entries.map((entry) => (
        <li key={entry.id}>
          <ListEntry
            icon={
              <img
                src={resolveGameImage(entry.image)}
                alt=""
                className="size-10 object-contain"
              />
            }
            title={entry.name}
            onClick={
              onSelect && ((event) => onSelect(entry, event.currentTarget))
            }
            description={entry.description}
          />
        </li>
      ))}
    </ul>
  )
}

export function LocationSheet({
  location,
  onClose,
}: {
  location: OutdoorLocation
  onClose: () => void
}) {
  const [resource, setResource] = useState<{
    entry: LocationResource
    trigger: HTMLButtonElement
  } | null>(null)
  const combat = useContext(CombatContext)
  const [tab, setTab] = useState('resources')

  return (
    <Tabs.Root value={tab} onValueChange={setTab} className="contents">
      <BottomSheet
        open={!combat?.overlayActive}
        size="expanded"
        title={location.name}
        eyebrow="Localização"
        icon={
          <Panel
            variant="muted"
            padded={false}
            className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[var(--rounded-md)]"
          >
            <img
              src={resolveGameImage(location.image)}
              alt=""
              className="size-full object-cover"
            />
          </Panel>
        }
        onClose={onClose}
        contentKey={tab}
        tabs={
          <Tabs.List aria-label="Atividades do local">
            <Tabs.Trigger value="resources">Recursos</Tabs.Trigger>
            <Tabs.Trigger value="invasion">Invasão</Tabs.Trigger>
          </Tabs.List>
        }
      >
        <div className="mx-auto max-w-4xl p-3 sm:p-5">
          <Tabs.Content value="resources">
            <LocationList
              entries={location.resources}
              onSelect={(entry, trigger) => setResource({ entry, trigger })}
              empty="Nenhum recurso disponível."
            />
          </Tabs.Content>
          <Tabs.Content value="invasion">
            <LocationList
              entries={location.enemies}
              onSelect={(entry, trigger) =>
                combat?.start({
                  locationId: location.id,
                  enemyId: entry.id,
                  sceneImage: location.image,
                  sceneName: location.name,
                  trigger,
                })
              }
              empty="Nenhum inimigo disponível."
            />
          </Tabs.Content>
        </div>
      </BottomSheet>
      {resource && (
        <ResourceCollectionModal
          locationId={location.id}
          resource={resource.entry}
          trigger={resource.trigger}
          onClose={() => setResource(null)}
        />
      )}
    </Tabs.Root>
  )
}
