import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/shared/lib/cn'
import { Spinner } from './spinner'

const buttonVariants = cva(
  'relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ring)]/60 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        solid:
          'border-transparent bg-[var(--button-background)] text-[var(--button-foreground)] hover:bg-[var(--button-background-hover)] active:bg-[var(--button-background-active)]',
        outline:
          'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] active:bg-[var(--surface-active)]',
        ghost:
          'border-[var(--border)] bg-[var(--button-background-ghost)] text-[var(--button-foreground-ghost)] hover:border-[var(--border-strong)] hover:bg-[var(--button-background-ghost-hover)] active:bg-[var(--button-background-ghost-active)]',
      },
      size: {
        default: 'h-10 px-4 py-2',
        xs: 'h-6 px-2 text-xs',
        sm: 'h-8 px-3',
        lg: 'h-12 px-6 text-base',
        xl: 'h-14 px-6 text-base',
        icon: 'size-9',
        'icon-xs': 'size-6',
        'icon-sm': 'size-8',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: {
      variant: 'solid',
      size: 'default',
    },
  },
)

export function Button({
  className,
  variant,
  size,
  type = 'button',
  loading = false,
  loadingLabel,
  disabled,
  children,
  'aria-label': ariaLabel,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean
    loadingLabel?: string
  }) {
  return (
    <button
      {...props}
      type={type}
      className={cn(buttonVariants({ variant, size, className }))}
      data-variant={variant ?? 'solid'}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={loading ? (loadingLabel ?? ariaLabel) : ariaLabel}
    >
      {loading ? (
        <>
          <span className="inline-flex items-center gap-2 opacity-0">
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
