import { useContext, useState } from 'react'
import { Link, useLoaderData, useNavigate } from 'react-router'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { city, indoorLocations } from './city-content'
import { CityInteriorCard } from './city-interior-card'
import { CityShortcuts } from './city-shortcuts'
import { CityView } from './city-view'
import { CraftingSheet } from './crafting/crafting-sheet'
import { GamePlayerContext } from './game-player'
import type { CityStatus } from './mail/mail-api'
import { MailSheet } from './mail/mail-sheet'
import { useCityStatus } from './mail/use-city-status'

export function CityInterior() {
  const game = useContext(GamePlayerContext)
  const loaderData = useLoaderData() as
    { cityStatus?: CityStatus | null } | null | undefined
  const navigate = useNavigate()
  const [blacksmithOpen, setBlacksmithOpen] = useState(false)
  const [craftingOpen, setCraftingOpen] = useState(false)
  const [mailOpen, setMailOpen] = useState(false)
  const { status: cityStatus, updateStatus } = useCityStatus(
    loaderData?.cityStatus,
    game?.player.id,
    game?.reconcile,
  )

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
        craftingOpen && game ? (
          <CraftingSheet game={game} onClose={() => setCraftingOpen(false)} />
        ) : mailOpen && game ? (
          <MailSheet
            game={game}
            onStatusChange={updateStatus}
            onClose={() => setMailOpen(false)}
          />
        ) : blacksmithOpen ? (
          <BottomSheet
            open
            size="expanded"
            title={indoorLocations.blacksmith.title}
            onClose={() => setBlacksmithOpen(false)}
          >
            {null}
          </BottomSheet>
        ) : undefined
      }
    >
      <CityShortcuts
        onCrafting={game ? () => setCraftingOpen(true) : undefined}
        onMail={game ? () => setMailOpen(true) : undefined}
        onAchievements={game?.openAchievements}
        hasUnreadMail={cityStatus.mail.hasUnread}
      />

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
          onClick={game ? () => void navigate('/game/city/market') : undefined}
          className="min-h-[13.5rem]"
        />
        <CityInteriorCard
          {...indoorLocations.missions}
          className="min-h-[13.5rem]"
        />
        <CityInteriorCard
          {...indoorLocations.blacksmith}
          onClick={() => setBlacksmithOpen(true)}
          className="col-span-2 min-h-[7.25rem]"
          iconPosition="left"
        />
      </section>
    </CityView>
  )
}
