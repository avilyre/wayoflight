import { getGameImage } from '@/shared/lib/game-images'

export function PlayerLevel({ level }: { level: number }) {
  return (
    <span className="shrink-0 whitespace-nowrap text-sm font-semibold text-[var(--text-secondary)]">
      Nv. {level}
    </span>
  )
}

export function GoldAmount({ gold }: { gold: string }) {
  return (
    <span
      className="flex shrink-0 items-center gap-0.5 text-xs tabular-nums"
      title={`Ouro ${gold}`}
    >
      <img
        src={getGameImage('interface', 'coins')}
        alt=""
        className="size-4 shrink-0"
      />
      <span className="sr-only">Ouro {gold}</span>
      <span aria-hidden="true">{gold}</span>
    </span>
  )
}
