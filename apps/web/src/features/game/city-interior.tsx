import { Link } from 'react-router'
import { getGameImage } from '@/shared/lib/game-images'
import { Text } from '@/shared/ui/text'
import { indoorLocations } from './city-content'
import { CityHeader } from './city-header'
import { LocationCard } from './location-card'

const entranceRow =
  'flex min-h-20 min-w-0 items-center gap-2 rounded-[var(--rounded-lg)] border border-[var(--border)] px-2 py-2 min-[380px]:px-4'

export function CityInterior() {
  return (
    <div className="city-area city-area-interior">
      <CityHeader label="Você está em" />
      <div className="city-scroll">
        <section
          aria-label="Locais da cidade"
          className="grid grid-cols-2 gap-3"
        >
          <Link
            to="/game/entrance"
            className={`${entranceRow} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]`}
          >
            <img
              src={getGameImage('interface', 'arrow-left')}
              alt=""
              className="size-8 shrink-0 object-contain min-[380px]:size-13"
            />
            <span className="min-w-0">
              <Text
                as="span"
                variant="headline-md"
                className="block text-lg leading-tight"
              >
                Entrada
              </Text>
              <Text as="span" variant="body-sm" className="block">
                Área externa
              </Text>
            </span>
          </Link>
          <article className={entranceRow}>
            <img
              src={getGameImage('interface', 'trophy')}
              alt=""
              className="size-8 shrink-0 object-contain min-[380px]:size-13"
            />
            <div className="min-w-0">
              <Text
                as="h3"
                variant="headline-md"
                className="text-lg leading-tight"
              >
                Ranking
              </Text>
              <Text variant="body-sm">#--</Text>
            </div>
          </article>
          <LocationCard
            {...indoorLocations.chat}
            className="col-span-2 min-h-32"
            iconPosition="left"
            titleClassName="text-lg"
          />
          <LocationCard {...indoorLocations.market} className="min-h-64" />
          <LocationCard
            {...indoorLocations.missions}
            className="min-h-64"
            titleClassName="text-lg"
          />
          <LocationCard
            {...indoorLocations.blacksmith}
            className="col-span-2 min-h-32"
            iconPosition="left"
            titleClassName="text-[22px]"
          />
        </section>
      </div>
    </div>
  )
}
