import { Text } from '@/shared/ui/text'
import { useState } from 'react'
import { useLoaderData } from 'react-router'
import type { OutdoorLocation } from './locations/location-api'
import { LocationSheet } from './locations/location-sheet'
import { CityHeader } from './city-header'
import { LocationCard } from './location-card'

export function CityEntrance() {
  const { locations } = useLoaderData() as {
    locations: readonly OutdoorLocation[]
  }
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = locations.find(({ id }) => id === selectedId)

  return (
    <div className="city-area city-area-exterior">
      <CityHeader label="Localização" />
      <div className="city-scroll flex flex-col gap-6">
        <LocationCard
          image="city/entrance"
          title="Entrar"
          description="Entrada principal da cidade"
          icon="interface/door"
          iconPosition="left"
          className="min-h-36 shrink-0"
          to="/game/city"
        />
        <section aria-labelledby="outskirts-heading">
          <Text
            as="h2"
            id="outskirts-heading"
            variant="label-mono"
            tone="tertiary"
            className="mb-6 tracking-widest"
          >
            Arredores
          </Text>
          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
            {locations.map((location) => (
              <LocationCard
                key={location.id}
                onClick={() => setSelectedId(location.id)}
                title={location.name}
                image={location.image}
                description={location.description}
                icon={location.icon}
                className="min-h-40"
                titleClassName="text-lg"
              />
            ))}
          </div>
        </section>
      </div>
      {selected && (
        <LocationSheet
          key={selected.id}
          location={selected}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  )
}
