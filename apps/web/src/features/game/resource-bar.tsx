import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'

export function ExperienceBar({
  value,
  max,
}: {
  value: number
  max: number | null
}) {
  return (
    <ResourceBar
      resource="experience"
      value={max === null ? 1 : value}
      max={max ?? 1}
      capped={max === null}
    />
  )
}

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

export const healthNumber = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 1,
  useGrouping: false,
})

interface ResourceBarProps {
  label?: string
  resource: 'health' | 'experience'
  value: number
  max: number
  capped?: boolean
  showValue?: boolean
  fillClassName?: string
  fillStyle?: CSSProperties
}

export function ResourceBar({
  resource,
  value,
  max,
  capped = false,
  showValue = true,
  fillClassName,
  fillStyle,
  label = resource === 'health' ? 'Vida' : 'Experiência',
}: ResourceBarProps) {
  const hasMax = Number.isFinite(max) && max > 0
  const current = Number.isFinite(value) ? Math.max(0, value) : 0
  const { percent, color } = healthIndicator(current, max)
  const display = resource === 'health' ? healthNumber.format(current) : current
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={hasMax ? max : undefined}
      aria-valuenow={hasMax ? Math.min(current, max) : undefined}
      aria-valuetext={
        capped
          ? 'Nível máximo atingido'
          : hasMax
            ? `${display} de ${max}`
            : `${current}, máximo indisponível`
      }
      title={
        capped
          ? 'Nível máximo atingido'
          : `${label}: ${display}/${hasMax ? max : '—'}`
      }
      className="relative grid min-h-4 min-w-0 place-items-center overflow-hidden rounded-full bg-[var(--surface-recessed)]"
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-y-0 left-0 rounded-full motion-safe:transition-[width,background-color]',
          fillClassName,
        )}
        style={{
          ...fillStyle,
          width: `${percent}%`,
          backgroundColor: resource === 'health' ? color : 'var(--experience)',
        }}
      />
      {showValue && (
        <span
          aria-hidden="true"
          className="relative max-w-full px-px py-px text-center text-[0.625rem] leading-none font-bold wrap-anywhere text-[var(--text-primary)] tabular-nums [paint-order:stroke_fill] [-webkit-text-stroke:2px_var(--surface-recessed)]"
        >
          {capped ? (
            'Máx.'
          ) : (
            <>
              {display}/<wbr />
              {hasMax ? max : '—'}
            </>
          )}
        </span>
      )}
    </span>
  )
}
