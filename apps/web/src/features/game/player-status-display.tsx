import { formatGold } from '@/shared/lib/format-gold'
import { getGameImage } from '@/shared/lib/game-images'
import { numberFormatter } from '@/shared/lib/number-format'

export function PlayerLevel({ level }: { level: number }) {
  return (
    <span className="shrink-0 whitespace-nowrap text-sm font-semibold text-[var(--text-secondary)]">
      Nv. {level}
    </span>
  )
}

export function GoldAmount({ gold }: { gold: number }) {
  const full = numberFormatter.format(gold)
  const display = formatGold(gold)
  return (
    <span
      className="flex shrink-0 items-center gap-0.5 text-xs tabular-nums"
      title={`Ouro ${full}`}
    >
      <img
        src={getGameImage('interface', 'coins')}
        alt=""
        className="size-4 shrink-0"
      />
      <span className="sr-only">Ouro {full}</span>
      <span aria-hidden="true">{display}</span>
    </span>
  )
}
