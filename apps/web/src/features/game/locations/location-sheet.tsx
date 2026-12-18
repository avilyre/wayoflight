import { useState } from 'react'
import { numberFormatter } from '@/shared/lib/number-format'
import { resolveGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { ListEntry } from '@/shared/ui/list-entry'
import { Panel } from '@/shared/ui/panel'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import type { LocationResource, OutdoorLocation } from './location-api'

function LocationList<T extends LocationResource>({
  entries,
  empty,
  rewards,
}: {
  entries: readonly T[]
  empty: string
  rewards?: (entry: T) => string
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
            description={
              <>
                <p>{entry.description}</p>
                {rewards && <p>{rewards(entry)}</p>}
              </>
            }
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
  const [tab, setTab] = useState('resources')

  return (
    <Tabs.Root value={tab} onValueChange={setTab} className="contents">
      <BottomSheet
        open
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
              src={resolveGameImage(location.icon ?? location.image)}
              alt=""
              className={
                location.icon
                  ? 'size-10 object-contain'
                  : 'size-full object-cover'
              }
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
              empty="Nenhum recurso disponível."
            />
          </Tabs.Content>
          <Tabs.Content value="invasion">
            <LocationList
              entries={location.enemies}
              empty="Nenhum inimigo disponível."
              rewards={({ experienceReward, goldReward }) =>
                `${numberFormatter.format(experienceReward)} XP · ${goldReward.map((gold) => numberFormatter.format(gold)).join('–')} ouro`
              }
            />
          </Tabs.Content>
        </div>
      </BottomSheet>
    </Tabs.Root>
  )
}
