import type { ComponentProps } from 'react'
import { cn } from '@/shared/lib/cn'
import { Spinner } from '@/shared/ui/spinner'
import './redesign-tokens.css'

export function RedesignButton({
  className,
  variant = 'outline',
  type = 'button',
  loading = false,
  loadingLabel,
  disabled,
  children,
  'aria-label': ariaLabel,
  ...props
}: ComponentProps<'button'> & {
  variant?: 'solid' | 'outline'
  loading?: boolean
  loadingLabel?: string
}) {
  return (
    <button
      {...props}
      type={type}
      data-variant={variant}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={loading ? (loadingLabel ?? ariaLabel) : ariaLabel}
      className={cn(
        'relative inline-flex h-14 w-full shrink-0 cursor-pointer items-center justify-center gap-2.5 rounded-full border px-6 text-base font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--rd-ring)]/60 disabled:pointer-events-none disabled:opacity-50',
        variant === 'solid'
          ? 'border-transparent bg-[var(--rd-solid-bg)] text-[var(--rd-solid-text)] hover:bg-[var(--rd-solid-bg-hover)] active:bg-[var(--rd-solid-bg-active)]'
          : 'border-[var(--rd-border)] bg-[var(--rd-surface)] text-[var(--rd-text-primary)] hover:border-[var(--rd-border-strong)] hover:bg-[var(--rd-surface-hover)] active:bg-[var(--rd-surface-active)]',
        className,
      )}
    >
      {loading ? (
        <>
          <span className="inline-flex items-center gap-2.5 opacity-0">
            {children}
          </span>
          <Spinner className="absolute" />
        </>
      ) : (
        children
      )}
    </button>
  )
}
