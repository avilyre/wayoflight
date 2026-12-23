import { CombatImpactLayer } from './combat/combat-impact-layer'
import type { ImpactBatch } from './combat/combat-impacts'
import { getGameImage } from '@/shared/lib/game-images'
import { ImageActionButton } from '@/shared/ui/image-action-button'
import { CharacterPortrait } from '@/shared/ui/character-portrait'
import { Separator } from '@/shared/ui/separator'
import { GoldAmount, PlayerLevel } from './player-status-display'
import { ExperienceBar, ResourceBar } from './resource-bar'

export interface PlayerStatus {
  name: string
  modelId: string
  level: number
  currentHp: number
  maxHp: number
  gold: number
  experience: number
  experienceForNextLevel: number | null
}

export function InventoryButton({
  onClick,
  disabled,
}: {
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <ImageActionButton
      image={getGameImage('interface', 'backpack')}
      label="Inventário"
      size="responsive"
      aria-haspopup="dialog"
      onClick={onClick}
      disabled={disabled}
    />
  )
}

export function PlayerNavbar({
  player,
  impact,
  onInventory,
  onSettings,
  inventoryDisabled,
}: {
  player: PlayerStatus
  impact?: ImpactBatch
  onInventory: () => void
  onSettings?: () => void
  inventoryDisabled?: boolean
}) {
  return (
    <header
      aria-label="Painel do jogador"
      className="fixed z-10 right-[max(0.75rem,env(safe-area-inset-right))] bottom-[var(--player-navbar-bottom)] left-[max(0.75rem,env(safe-area-inset-left))] mx-auto flex min-h-[var(--player-navbar-height)] max-w-lg items-center justify-between gap-2 rounded-full border border-[var(--border)] bg-[var(--panel-background)] p-2 shadow-[var(--shadow-soft)]"
    >
      <div className="relative size-12 shrink-0">
        <div className="size-full overflow-hidden rounded-full border border-[var(--border)]">
          <CharacterPortrait
            modelId={player.modelId}
            name={player.name}
            className="size-full border-0 [&:is(img)]:scale-125"
          />
        </div>
        <CombatImpactLayer batch={impact} target="player" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex h-5 min-w-0 items-center gap-1.5">
          <p
            className="flex min-w-0 items-center gap-1 text-sm font-semibold"
            title={`Nível ${player.level} · ${player.name}`}
          >
            <PlayerLevel level={player.level} />
            <span className="min-w-0 truncate">{player.name}</span>
          </p>
          <Separator
            orientation="vertical"
            className="self-center data-[orientation=vertical]:h-3"
          />
          <GoldAmount gold={String(player.gold)} />
        </div>
        <div className="grid grid-cols-2 gap-1">
          <ResourceBar
            resource="health"
            value={player.currentHp}
            max={player.maxHp}
          />
          <ExperienceBar
            value={player.experience}
            max={player.experienceForNextLevel}
          />
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <InventoryButton onClick={onInventory} disabled={inventoryDisabled} />
        {onSettings && (
          <ImageActionButton
            image={getGameImage('interface', 'settings')}
            label="Configurações"
            size="responsive"
            aria-haspopup="dialog"
            onClick={onSettings}
          />
        )}
      </div>
    </header>
  )
}
