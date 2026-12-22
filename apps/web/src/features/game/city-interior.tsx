import { useContext, useState } from 'react'
import { CraftingSheet } from './crafting/crafting-sheet'
import { GamePlayerContext } from './game-player'
import { Link } from 'react-router'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Separator } from '@/shared/ui/separator'
import { indoorLocations } from './city-content'
import { CityHeader } from './city-header'
import { CityShortcuts } from './city-shortcuts'
import { LocationCard } from './location-card'

export function CityInterior() {
  const game = useContext(GamePlayerContext)
  const [openLocation, setOpenLocation] = useState<'market' | 'blacksmith'>()
  const closeLocation = () => setOpenLocation(undefined)
  return (
    <div className="city-area city-area-interior">
      <CityHeader
        label={
          <Link
            to="/game/entrance"
            className="-mt-3 -ml-1 flex h-11 w-fit items-center gap-1.5 text-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
          >
            <img
              src={getGameImage('interface', 'arrow-left')}
              alt=""
              className="size-6 object-contain"
            />
            Voltar aos arredores
          </Link>
        }
        showDescription={false}
      />
      <div className="city-scroll content-enter space-y-3 pt-1">
        <CityShortcuts onAchievements={game?.openAchievements} />
        <Separator className="opacity-70" />
        <section
          aria-label="Locais da cidade"
          className="grid grid-cols-2 gap-3"
        >
          <LocationCard
            {...indoorLocations.chat}
            className="col-span-2 min-h-32"
            iconPosition="left"
            titleClassName="text-lg"
          />
          <LocationCard
            {...indoorLocations.market}
            onClick={game ? () => setOpenLocation('market') : undefined}
            className="min-h-64"
          />
          <LocationCard
            {...indoorLocations.missions}
            className="min-h-64"
            titleClassName="text-lg"
          />
          <LocationCard
            {...indoorLocations.blacksmith}
            onClick={() => setOpenLocation('blacksmith')}
            className="col-span-2 min-h-32"
            iconPosition="left"
            titleClassName="text-[22px]"
          />
        </section>
      </div>
      {openLocation === 'market' && game && (
        <CraftingSheet
          game={game}
          location={indoorLocations.market}
          onClose={closeLocation}
        />
      )}
      {openLocation === 'blacksmith' && (
        <BottomSheet
          open
          size="expanded"
          title={indoorLocations.blacksmith.title}
          onClose={closeLocation}
        >
          {null}
        </BottomSheet>
      )}
    </div>
  )
}
