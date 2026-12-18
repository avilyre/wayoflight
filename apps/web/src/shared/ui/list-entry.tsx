import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Panel } from './panel'

export function ListEntry({
  icon,
  title,
  description,
  className,
}: {
  icon: ReactNode
  title: ReactNode
  description?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-full border border-[var(--border)] py-2 pl-2 pr-4 text-left',
        className,
      )}
    >
      <Panel
        variant="muted"
        padded={false}
        className="grid size-12 shrink-0 place-items-center rounded-full"
      >
        {icon}
      </Panel>
      <div className="min-w-0 wrap-anywhere">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          {title}
        </p>
        {description && (
          <div className="text-xs text-[var(--text-secondary)]">
            {description}
          </div>
        )}
      </div>
    </div>
  )
}
