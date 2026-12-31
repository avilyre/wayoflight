import { useContext, useState } from 'react'
import { Link } from 'react-router'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { city, indoorLocations } from './city-content'
import { CityInteriorCard } from './city-interior-card'
import { CityShortcuts } from './city-shortcuts'
import { CityView } from './city-view'
import { CraftingSheet } from './crafting/crafting-sheet'
import { GamePlayerContext } from './game-player'

export function CityInterior() {
  const game = useContext(GamePlayerContext)
  const [openLocation, setOpenLocation] = useState<'market' | 'blacksmith'>()
  const closeLocation = () => setOpenLocation(undefined)

  return (
    <CityView
      area="interior"
      heroClassName="h-[9.25rem]"
      bodyClassName="-mt-11 gap-3"
      headerClassName="space-y-0.5"
      eyebrow={
        <Link
          to="/game/entrance"
          className="-ml-1 flex h-11 w-fit items-center gap-2 text-sm font-semibold text-[var(--text-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
        >
          <img
            src={getGameImage('interface', 'arrow-left')}
            alt=""
            className="size-6 object-contain"
          />
          Voltar aos arredores
        </Link>
      }
      title={city.name}
      overlay={
        <>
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
        </>
      }
    >
      <CityShortcuts onAchievements={game?.openAchievements} />

      <div
        role="separator"
        data-slot="separator"
        className="interior-divider h-px w-full"
      />

      <section aria-label="Locais da cidade" className="grid grid-cols-2 gap-3">
        <CityInteriorCard
          {...indoorLocations.chat}
          className="col-span-2 min-h-[7.25rem]"
          iconPosition="left"
        />
        <CityInteriorCard
          {...indoorLocations.market}
          onClick={game ? () => setOpenLocation('market') : undefined}
          className="min-h-[13.5rem]"
        />
        <CityInteriorCard
          {...indoorLocations.missions}
          className="min-h-[13.5rem]"
        />
        <CityInteriorCard
          {...indoorLocations.blacksmith}
          onClick={() => setOpenLocation('blacksmith')}
          className="col-span-2 min-h-[7.25rem]"
          iconPosition="left"
        />
      </section>
    </CityView>
  )
}
