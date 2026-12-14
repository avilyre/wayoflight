import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { getGameImage } from '@/shared/lib/game-images'
import { Button } from './button'

interface ItemSlotProps {
  label: string
  children?: ReactNode
  locked?: boolean
  disabled?: boolean
  onClick?: () => void
  className?: string
}

export function ItemSlot({
  label,
  children,
  locked = false,
  disabled,
  onClick,
  className,
}: ItemSlotProps) {
  const frame = cn(
    'grid aspect-square w-full max-w-16 place-items-center rounded-[var(--rounded-md)] border border-[var(--border)]',
    locked ? 'bg-[var(--surface-recessed)]' : 'bg-[var(--surface-slot)]',
    className,
  )
  const content = (
    <span
      aria-hidden="true"
      className="grid size-3/5 place-items-center text-[var(--text-secondary)] [&>img]:size-full [&>img]:object-contain [&>svg]:size-full [&>svg]:max-w-6"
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
        aria-label={label}
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'h-auto p-0 enabled:hover:bg-[var(--panel-background-alt)]',
          frame,
        )}
      >
        {content}
      </Button>
    )
  }

  return (
    <div className={frame}>
      {content}
      <span className="sr-only">{label}</span>
    </div>
  )
}
