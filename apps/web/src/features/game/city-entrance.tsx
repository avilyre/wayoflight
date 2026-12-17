import { Text } from '@/shared/ui/text'
import { outdoorLocations } from './city-content'
import { CityHeader } from './city-header'
import { LocationCard } from './location-card'

export function CityEntrance() {
  return (
    <div className="city-area city-area-exterior">
      <CityHeader label="Localização" />
      <div className="city-scroll flex flex-col gap-6">
        <LocationCard
          image="entrance"
          title="Entrar"
          description="Entrada principal da cidade"
          icon="door"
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
            {outdoorLocations.map((location) => (
              <LocationCard
                key={location.image}
                {...location}
                className="min-h-40"
                titleClassName="text-lg"
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
