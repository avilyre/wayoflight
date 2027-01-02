import type { ComponentPropsWithoutRef, MouseEvent, ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { LockedIconOverlay } from './icon-overlay'
import { Panel } from './panel'

export function ListEntry({
  icon,
  title,
  description,
  className,
  onClick,
  action,
  locked = false,
  opensDialog = false,
  buttonProps,
}: {
  icon: ReactNode
  title: ReactNode
  description?: ReactNode
  className?: string
  action?: ReactNode
  locked?: boolean
  opensDialog?: boolean
  buttonProps?: Omit<
    ComponentPropsWithoutRef<'button'>,
    'children' | 'className' | 'onClick' | 'type'
  > &
    Record<`data-${string}`, string | number | boolean | undefined>
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void
}) {
  const rowClass = cn(
    'flex items-center gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] py-2 pl-2 pr-4 text-left transition-colors',
    onClick &&
      'w-full disabled:opacity-50 aria-disabled:opacity-50 enabled:not-aria-disabled:cursor-pointer enabled:not-aria-disabled:hover:border-[var(--gold-primary)] enabled:not-aria-disabled:hover:bg-[var(--surface-hover)]',
    className,
  )
  const content = (
    <>
      <Panel
        as="span"
        variant="muted"
        padded={false}
        className="relative grid size-12 shrink-0 place-items-center rounded-full"
      >
        {icon}
        {locked && <LockedIconOverlay />}
      </Panel>
      <span className="min-w-0 flex-1 wrap-anywhere">
        <span
          data-slot="list-entry-title"
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          {title}
        </span>
        {description && (
          <span
            data-slot="list-entry-description"
            className={cn(
              typeof description === 'string' ? 'line-clamp-2' : 'block',
              'text-xs text-[var(--text-secondary)]',
            )}
          >
            {description}
          </span>
        )}
      </span>
    </>
  )

  if (onClick && action) {
    const inactive = Boolean(
      buttonProps?.disabled ||
      buttonProps?.['aria-disabled'] === true ||
      buttonProps?.['aria-disabled'] === 'true',
    )
    return (
      <div
        data-slot="list-entry"
        className={cn(
          'flex items-stretch gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] pr-4 transition-colors',
          !inactive &&
            'hover:border-[var(--gold-primary)] hover:bg-[var(--surface-hover)]',
          className,
        )}
      >
        <button
          {...buttonProps}
          type="button"
          onClick={onClick}
          aria-haspopup={opensDialog ? 'dialog' : undefined}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-full py-2 pl-2 text-left disabled:opacity-50 aria-disabled:opacity-50 enabled:not-aria-disabled:cursor-pointer"
        >
          {content}
        </button>
        <div className="flex shrink-0 items-center">{action}</div>
      </div>
    )
  }

  return onClick ? (
    <button
      {...buttonProps}
      type="button"
      onClick={onClick}
      aria-haspopup={opensDialog ? 'dialog' : undefined}
      className={rowClass}
      data-slot="list-entry"
    >
      {content}
    </button>
  ) : (
    <div data-slot="list-entry" className={rowClass}>
      {content}
      {action}
    </div>
  )
}
