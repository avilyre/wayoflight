import type { CSSProperties } from 'react'
import { Text } from './text'

interface QuantitySliderProps {
  id: string
  value: number
  max: number
  onChange: (value: number) => void
  disabled?: boolean
  label?: string
  ariaLabel?: string
}

export function QuantitySlider({
  id,
  value,
  max,
  onChange,
  disabled = false,
  label = 'Quantidade',
  ariaLabel,
}: QuantitySliderProps) {
  const upper = Math.max(1, Math.trunc(max))
  const selected = Math.min(upper, Math.max(1, Math.trunc(value)))
  const fill = upper === 1 ? 0 : ((selected - 1) / (upper - 1)) * 100

  return (
    <div className="space-y-2 px-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="font-[family-name:var(--font-mono)] text-[length:var(--label-mono-size)] leading-[var(--label-mono-line)] tracking-[0.05em] uppercase text-[var(--text-secondary)]"
        >
          {label}
        </label>
        <output
          htmlFor={id}
          aria-label="Quantidade selecionada"
          className="font-[family-name:var(--font-mono)] text-sm tabular-nums"
        >
          {selected}x
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={1}
        max={upper}
        step={1}
        value={selected}
        aria-label={ariaLabel}
        disabled={disabled || upper === 1}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
        style={{ '--quantity-slider-fill': `${fill}%` } as CSSProperties}
        className="quantity-slider"
      />
      <div className="flex justify-between px-1">
        <Text as="span" variant="label-mono" tone="tertiary">
          1
        </Text>
        <Text as="span" variant="label-mono" tone="tertiary">
          {upper}
        </Text>
      </div>
    </div>
  )
}
