import { getGameImage } from '@/shared/lib/game-images'
import { ImageActionButton } from '@/shared/ui/image-action-button'
import { PlayerHealthRing } from './player-health-ring'

export interface PlayerStatus {
  name: string
  modelId: string
  level: number
  currentHp: number
  maxHp: number
  gold: number
  experience: number
}

const compactNumber = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const fullNumber = new Intl.NumberFormat('pt-BR')

function PlayerResources({
  gold,
  experience,
}: Pick<PlayerStatus, 'gold' | 'experience'>) {
  return (
    <div className="flex min-w-0 gap-2 text-xs tabular-nums">
      {(
        [
          { icon: 'coins', label: 'Ouro', value: gold },
          { icon: 'star', label: 'XP', value: experience },
        ] as const
      ).map(({ icon, label, value }) => (
        <span
          key={icon}
          className="flex min-w-0 items-center gap-0.5"
          title={`${label} ${fullNumber.format(value)}`}
        >
          <img
            src={getGameImage('interface', icon)}
            alt=""
            className="size-4 shrink-0"
          />
          <span className="sr-only">
            {label} {fullNumber.format(value)}
          </span>
          <span aria-hidden="true" className="truncate">
            {compactNumber.format(value)}
          </span>
        </span>
      ))}
    </div>
  )
}

export function PlayerNavbar({
  player,
  onInventory,
  onSettings,
}: {
  player: PlayerStatus
  onInventory: () => void
  onSettings: () => void
}) {
  return (
    <header
      aria-label="Painel do jogador"
      className="fixed right-[max(0.75rem,env(safe-area-inset-right))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-[max(0.75rem,env(safe-area-inset-left))] mx-auto flex max-w-lg items-center justify-between gap-2 rounded-full border border-[var(--border)] bg-[var(--panel-background)] p-2 shadow-[var(--shadow-soft)]"
    >
      <div className="flex min-w-0 items-center gap-2 pl-1">
        <PlayerHealthRing {...player} />
        <div className="min-w-0">
          <p
            className="truncate text-sm font-semibold"
            title={`Nível ${player.level} · ${player.name}`}
          >
            <span className="whitespace-nowrap text-[var(--text-secondary)]">
              Nv. {player.level}
            </span>{' '}
            {player.name}
          </p>
          <PlayerResources {...player} />
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <ImageActionButton
          image={getGameImage('interface', 'backpack')}
          label="Inventário"
          aria-haspopup="dialog"
          onClick={onInventory}
        />
        <ImageActionButton
          image={getGameImage('interface', 'settings')}
          label="Configurações"
          aria-haspopup="dialog"
          onClick={onSettings}
        />
      </div>
    </header>
  )
}
