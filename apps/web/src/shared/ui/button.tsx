import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/shared/lib/cn'
import { Spinner } from './spinner'

const buttonVariants = cva(
  'relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[var(--rounded)] border text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/50 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        solid:
          'rounded-full border-transparent bg-[var(--button-background)] text-[var(--button-foreground)]',
        outline:
          'rounded-full border-[var(--border)] bg-[transparent] text-[var(--text-primary)]',
        ghost:
          'rounded-full border-[var(--border)] bg-[var(--button-background-ghost)] text-[var(--button-foreground-ghost)]',
      },
      size: {
        default: 'h-10 px-4 py-2',
        xs: 'h-6 px-2 text-xs',
        sm: 'h-8 px-3',
        lg: 'h-12 px-6 text-base',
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
          <span className="opacity-0">{children}</span>
          <Spinner className="absolute" />
        </>
      ) : (
        children
      )}
    </button>
  )
}
