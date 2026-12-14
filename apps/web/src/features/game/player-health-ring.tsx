import { CharacterPortrait } from '@/shared/ui/character-portrait'

export function healthIndicator(currentHp: number, maxHp: number) {
  const percent =
    Number.isFinite(currentHp) && Number.isFinite(maxHp) && maxHp > 0
      ? Math.min(100, Math.max(0, (currentHp / maxHp) * 100))
      : 0
  const color =
    percent > 50
      ? 'var(--success)'
      : percent > 25
        ? 'var(--warning)'
        : 'var(--danger)'
  return { percent, color }
}

export function PlayerHealthRing({
  currentHp,
  maxHp,
  modelId,
  name,
}: {
  currentHp: number
  maxHp: number
  modelId: string
  name: string
}) {
  const { percent, color } = healthIndicator(currentHp, maxHp)

  return (
    <div className="relative size-12 shrink-0">
      <div className="absolute inset-[var(--health-ring-width)] overflow-hidden rounded-full">
        <CharacterPortrait
          modelId={modelId}
          name={name}
          className="size-full border-0 [&:is(img)]:scale-125"
        />
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        className="absolute inset-0 size-full -rotate-90 fill-none"
      >
        <circle
          cx="24"
          cy="24"
          r="22"
          stroke="var(--surface-recessed)"
          strokeWidth="var(--health-ring-width)"
        />
        <circle
          cx="24"
          cy="24"
          r="22"
          pathLength="100"
          stroke={color}
          strokeWidth="var(--health-ring-width)"
          strokeDasharray={`${percent} 100`}
          className="motion-safe:transition-[stroke,stroke-dasharray]"
        />
      </svg>
      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/4 rounded-full border border-[var(--border)] bg-[var(--panel-background)] px-1 text-[0.625rem] leading-tight whitespace-nowrap tabular-nums shadow-[var(--shadow-soft)]">
        <span className="sr-only">Vida </span>
        {currentHp}/{maxHp}
      </span>
    </div>
  )
}
