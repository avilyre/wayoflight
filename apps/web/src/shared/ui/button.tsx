import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '@/shared/lib/cn'

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[var(--rounded)] border text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/50 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default:
          'rounded-full border-transparent bg-[var(--button-background)] text-[var(--button-foreground)]',
        secondary:
          'rounded-full border-transparent bg-[var(--button-background-secondary)] text-[var(--button-foreground)]',
        outline:
          'rounded-full border-[var(--border)] bg-[transparent] text-[var(--text-primary)]',
        ghost:
          'rounded-full border-[var(--border)] bg-[var(--button-background-ghost)] text-[var(--button-foreground-ghost)]',
        destructive:
          'rounded-full border-transparent bg-[var(--button-background-danger)] text-[var(--button-foreground)]',
        link: 'rounded-full border-transparent bg-transparent p-0 text-[var(--button-background)] underline-offset-4 hover:underline',
        pill: 'rounded-full border-none bg-[var(--button-background)] text-[var(--button-foreground)]',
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
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
