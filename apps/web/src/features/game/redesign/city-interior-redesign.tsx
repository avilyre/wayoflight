import { useContext, useEffect, useRef, useState } from 'react'
import { Link, useNavigationType } from 'react-router'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { city, indoorLocations } from '../city-content'
import { CraftingSheet } from '../crafting/crafting-sheet'
import { GamePlayerContext } from '../game-player'
import { CityInteriorCardRedesign } from './city-interior-card-redesign'
import { CityShortcutsRedesign } from './city-shortcuts-redesign'
import '@/shared/redesign/redesign-tokens.css'

export function CityInteriorRedesign() {
  const game = useContext(GamePlayerContext)
  const [openLocation, setOpenLocation] = useState<'market' | 'blacksmith'>()
  const closeLocation = () => setOpenLocation(undefined)
  const heading = useRef<HTMLHeadingElement>(null)
  const navigationType = useNavigationType()

  useEffect(() => {
    if (navigationType !== 'POP')
      heading.current?.focus({ preventScroll: true })
  }, [navigationType])

  return (
    <div
      data-city-interior-scroll
      className="rd-page-canvas rd-entrance-scroll"
    >
      <div className="content-enter mx-auto w-full max-w-lg">
        <div
          aria-hidden="true"
          className="relative h-[9.25rem] w-full overflow-hidden sm:rounded-b-[var(--rd-card-radius)]"
        >
          <img
            src={getGameImage('city', 'entrance')}
            alt=""
            className="size-full object-cover object-[center_42%]"
          />
          <div className="rd-hero-fade pointer-events-none absolute inset-0" />
        </div>

        <div className="relative z-10 -mt-11 flex flex-col gap-3 pr-[max(1.25rem,env(safe-area-inset-right))] pl-[max(1.25rem,env(safe-area-inset-left))]">
          <header className="space-y-0.5">
            <Link
              to="/game/entrance"
              className="-ml-1 flex h-11 w-fit items-center gap-2 text-sm font-semibold text-[var(--rd-text-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rd-ring)]"
            >
              <img
                src={getGameImage('interface', 'arrow-left')}
                alt=""
                className="size-6 object-contain"
              />
              Voltar aos arredores
            </Link>
            <h1
              ref={heading}
              tabIndex={-1}
              className="font-[family-name:var(--font-display)] text-[1.625rem] leading-[1.15] font-bold tracking-[0.02em] text-[var(--rd-text-heading)] uppercase focus:outline-none min-[375px]:text-[1.75rem]"
            >
              {city.name}
            </h1>
          </header>

          <CityShortcutsRedesign onAchievements={game?.openAchievements} />

          <div
            role="separator"
            data-slot="separator"
            className="rd-interior-divider h-px w-full"
          />

          <section
            aria-label="Locais da cidade"
            className="grid grid-cols-2 gap-3"
          >
            <CityInteriorCardRedesign
              {...indoorLocations.chat}
              className="col-span-2 min-h-[7.25rem]"
              iconPosition="left"
            />
            <CityInteriorCardRedesign
              {...indoorLocations.market}
              onClick={game ? () => setOpenLocation('market') : undefined}
              className="min-h-[13.5rem]"
            />
            <CityInteriorCardRedesign
              {...indoorLocations.missions}
              className="min-h-[13.5rem]"
            />
            <CityInteriorCardRedesign
              {...indoorLocations.blacksmith}
              onClick={() => setOpenLocation('blacksmith')}
              className="col-span-2 min-h-[7.25rem]"
              iconPosition="left"
            />
          </section>
        </div>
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
