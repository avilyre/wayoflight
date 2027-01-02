import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { getGameImage } from '@/shared/lib/game-images'
import { Button } from './button'

interface ItemSlotProps {
  label: string
  children?: ReactNode
  placeholder?: boolean
  locked?: boolean
  quantity?: number
  quantityLabel?: string
  stackable?: boolean
  disabled?: boolean
  onClick?: () => void
  className?: string
}

export function ItemSlot({
  label,
  children,
  placeholder = false,
  locked = false,
  quantity = 1,
  quantityLabel,
  stackable = false,
  disabled,
  onClick,
  className,
}: ItemSlotProps) {
  const showQuantity = !locked && stackable && quantity > 1
  const badge = !locked
    ? (quantityLabel ?? (showQuantity ? `x${quantity}` : null))
    : null
  const accessibleLabel =
    !quantityLabel && showQuantity ? `${label}, ${quantity} unidades` : label
  const count = badge && (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute right-0.5 bottom-0.5 max-w-[calc(100%-0.25rem)] truncate rounded-[var(--rounded-sm)] bg-[var(--surface-recessed)]/85 px-1 text-right text-xs leading-tight font-semibold text-[var(--text-primary)] [text-shadow:0_1px_2px_black]"
    >
      {badge}
    </span>
  )
  const frame = cn(
    'relative grid aspect-square w-full max-w-16 place-items-center rounded-[var(--rounded-md)] border border-[var(--border)]',
    locked ? 'bg-[var(--surface-recessed)]' : 'bg-[var(--surface-slot)]',
    className,
  )
  const content = (
    <span
      aria-hidden="true"
      className={cn(
        'grid place-items-center [&>img]:size-full [&>img]:object-contain [&>svg]:size-full',
        locked || placeholder ? 'size-3/5' : 'size-3/4',
        placeholder
          ? 'text-[var(--text-tertiary)]'
          : 'text-[var(--text-secondary)]',
      )}
    >
      {locked ? (
        <img
          src={getGameImage('interface', 'padlock')}
          alt=""
          className="max-w-7"
        />
      ) : (
        children
      )}
    </span>
  )

  if (onClick && !locked) {
    return (
      <Button
        variant="outline"
        size="default"
        aria-label={accessibleLabel}
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'h-auto p-0 enabled:hover:bg-[var(--panel-background-alt)]',
          frame,
        )}
      >
        {content}
        {count}
      </Button>
    )
  }

  return (
    <div className={frame}>
      {content}
      {count}
      <span className="sr-only">{accessibleLabel}</span>
    </div>
  )
}
