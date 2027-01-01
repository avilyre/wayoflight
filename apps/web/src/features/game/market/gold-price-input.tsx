import { cn } from '@/shared/lib/cn'
import { formatGold } from '@/shared/lib/format-gold'
import { getGameImage } from '@/shared/lib/game-images'
import { numberFormatter } from '@/shared/lib/number-format'

export function MarketPriceBadge({ price }: { price: number }) {
  const full = numberFormatter.format(price)
  const display = formatGold(price)
  return (
    <span
      className="flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--text-primary)] tabular-nums"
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

type GoldPriceInputProps =
  | {
      readOnly: true
      value: number
      label?: string
      className?: string
    }
  | {
      readOnly?: false
      value: string
      onChange: (value: string) => void
      disabled?: boolean
      label?: string
      className?: string
    }

export function GoldPriceInput(props: GoldPriceInputProps) {
  const readOnly = Boolean(props.readOnly)
  const displayValue = props.readOnly ? formatGold(props.value) : props.value
  const ariaLabel =
    props.label ??
    (props.readOnly
      ? `Preço em ouro: ${numberFormatter.format(props.value)}`
      : 'Preço em ouro')

  return (
    <div
      className={cn(
        'relative flex h-11 w-28 items-center rounded-full border border-[var(--border)] bg-[var(--input-background)] pl-3 pr-3 transition-colors focus-within:border-[var(--border-strong)] focus-within:ring-2 focus-within:ring-[var(--ring)]/60',
        props.className,
      )}
    >
      <img
        src={getGameImage('interface', 'coins')}
        alt=""
        aria-hidden="true"
        className="pointer-events-none mr-1.5 size-4 shrink-0 object-contain"
      />
      <input
        type="text"
        inputMode={readOnly ? undefined : 'numeric'}
        pattern={readOnly ? undefined : '[0-9]*'}
        aria-label={ariaLabel}
        readOnly={readOnly}
        disabled={props.readOnly ? false : props.disabled}
        value={displayValue}
        onChange={
          props.readOnly
            ? undefined
            : (event) => {
                const digits = event.target.value.replace(/\D/g, '').slice(0, 6)
                const normalized = digits.replace(/^0+(?=\d)/, '') || '0'
                props.onChange(normalized)
              }
        }
        className="min-w-0 flex-1 bg-transparent text-sm font-medium text-[var(--input-foreground)] tabular-nums outline-none disabled:opacity-50"
      />
    </div>
  )
}
