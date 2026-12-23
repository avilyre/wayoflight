import { cn } from '@/shared/lib/cn'

export function LoadingBar({
  label = 'Carregando jogo',
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      className={cn(
        'relative min-h-4 w-full min-w-0 overflow-hidden rounded-full bg-[var(--surface-recessed)]',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="loading-bar-fill absolute inset-y-0 left-0 rounded-full"
      />
    </div>
  )
}
