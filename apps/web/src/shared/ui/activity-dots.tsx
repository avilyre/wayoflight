import { cn } from '@/shared/lib/cn'

export function ActivityDots({ className }: { className?: string }) {
  return (
    <div
      className={cn('flex justify-center gap-2.5', className)}
      aria-hidden="true"
    >
      <i className="activity-dot" />
      <i className="activity-dot" />
      <i className="activity-dot" />
    </div>
  )
}
