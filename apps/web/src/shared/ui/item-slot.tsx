import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { getGameImage } from '@/shared/lib/game-images'
import { Button } from './button'

interface ItemSlotProps {
  label: string
  children?: ReactNode
  locked?: boolean
  quantity?: number
  stackable?: boolean
  disabled?: boolean
  onClick?: () => void
  className?: string
}

export function ItemSlot({
  label,
  children,
  locked = false,
  quantity = 1,
  stackable = false,
  disabled,
  onClick,
  className,
}: ItemSlotProps) {
  const showQuantity = !locked && stackable && quantity > 1
  const accessibleLabel = showQuantity
    ? `${label}, ${quantity} unidades`
    : label
  const count = showQuantity && (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0.5 bottom-0.5 truncate text-right text-xs font-semibold text-[var(--text-primary)] [text-shadow:0_1px_2px_black]"
    >
      x{quantity}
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
        'grid size-3/5 place-items-center text-[var(--text-secondary)] [&>img]:size-full [&>img]:object-contain [&>svg]:size-full [&>svg]:max-w-6',
        !locked && 'has-[>img]:size-4/5',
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
