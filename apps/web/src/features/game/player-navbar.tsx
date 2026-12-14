import { getGameImage } from '@/shared/lib/game-images'
import { ImageActionButton } from '@/shared/ui/image-action-button'
import { CharacterPortrait } from '@/shared/ui/character-portrait'
import { Separator } from '@/shared/ui/separator'
import { ResourceBar, previewExperience } from './resource-bar'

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

function GoldAmount({ gold }: { gold: number }) {
  return (
    <span
      className="flex shrink-0 items-center gap-0.5 text-xs tabular-nums"
      title={`Ouro ${fullNumber.format(gold)}`}
    >
      <img
        src={getGameImage('interface', 'coins')}
        alt=""
        className="size-4 shrink-0"
      />
      <span className="sr-only">Ouro {fullNumber.format(gold)}</span>
      <span aria-hidden="true">{compactNumber.format(gold)}</span>
    </span>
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
      <div className="size-12 shrink-0 overflow-hidden rounded-full border border-[var(--border)]">
        <CharacterPortrait
          modelId={player.modelId}
          name={player.name}
          className="size-full border-0 [&:is(img)]:scale-125"
        />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex h-5 min-w-0 items-center gap-1.5">
          <p
            className="flex min-w-0 items-center gap-1 text-sm font-semibold"
            title={`Nível ${player.level} · ${player.name}`}
          >
            <span className="shrink-0 whitespace-nowrap text-[var(--text-secondary)]">
              Nv. {player.level}
            </span>
            <span className="min-w-0 truncate">{player.name}</span>
          </p>
          <Separator
            orientation="vertical"
            className="self-center data-[orientation=vertical]:h-3"
          />
          <GoldAmount gold={player.gold} />
        </div>
        <div className="grid grid-cols-2 gap-1">
          <ResourceBar
            resource="health"
            value={player.currentHp}
            max={player.maxHp}
            showValue
          />
          <ResourceBar resource="experience" {...previewExperience} showValue />
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <ImageActionButton
          image={getGameImage('interface', 'backpack')}
          label="Inventário"
          size="responsive"
          aria-haspopup="dialog"
          onClick={onInventory}
        />
        <ImageActionButton
          image={getGameImage('interface', 'settings')}
          label="Configurações"
          size="responsive"
          aria-haspopup="dialog"
          onClick={onSettings}
        />
      </div>
    </header>
  )
}
