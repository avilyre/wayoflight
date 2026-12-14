import { cn } from '@/shared/lib/cn'

export const previewExperience = { value: 50, max: 100 } as const

const compactNumber = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 0,
})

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

interface ResourceBarProps {
  resource: 'health' | 'experience'
  value: number
  max: number
  showValue?: boolean
}

export function ResourceBar({
  resource,
  value,
  max,
  showValue = false,
}: ResourceBarProps) {
  const hasMax = Number.isFinite(max) && max > 0
  const current = Number.isFinite(value) ? Math.max(0, value) : 0
  const { percent, color } = healthIndicator(current, max)
  const label = resource === 'health' ? 'Vida' : 'Experiência'
  const display = `${compactNumber.format(current)}/${hasMax ? compactNumber.format(max) : '—'}`
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={hasMax ? max : undefined}
      aria-valuenow={hasMax ? Math.min(current, max) : undefined}
      aria-valuetext={
        hasMax ? `${current} de ${max}` : `${current}, máximo indisponível`
      }
      title={`${label}: ${current}/${hasMax ? max : '—'}`}
      className={cn(
        'relative min-w-0 overflow-hidden rounded-full bg-[var(--surface-recessed)]',
        showValue ? 'h-4' : 'h-2',
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 rounded-full motion-safe:transition-[width,background-color]"
        style={{
          width: `${percent}%`,
          backgroundColor: resource === 'health' ? color : 'var(--experience)',
        }}
      />
      {showValue && (
        <span
          aria-hidden="true"
          className="relative grid h-full place-items-center whitespace-nowrap text-[0.625rem] leading-none font-bold text-[var(--text-primary)] tabular-nums [paint-order:stroke_fill] [-webkit-text-stroke:2px_var(--surface-recessed)]"
        >
          {display}
        </span>
      )}
    </div>
  )
}
