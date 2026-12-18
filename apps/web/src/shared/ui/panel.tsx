import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/shared/lib/cn'

const panelVariants = cva(
  'rounded-[var(--rounded-lg)] border shadow-[var(--shadow-soft)]',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--panel-background)] text-[var(--panel-foreground)] border-[var(--border)]',
        transparent:
          'bg-[transparent]! text-[var(--panel-foreground)] border-none px-0! shadow-none',
        subtle:
          'bg-[var(--panel-background-alt)] text-[var(--panel-foreground)] border-[var(--border)]',
        muted:
          'bg-[var(--panel-muted)] text-[var(--panel-foreground)] border-[var(--border)]',
        overlay:
          'bg-[var(--background-overlay)] text-[var(--text-inverse)] border-[var(--border-strong)] backdrop-blur-md',
        danger: 'bg-[var(--danger)]/20 text-[var(--danger)] border-0',
      },
      padded: {
        true: 'p-4',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      padded: true,
    },
  },
)

type PanelProps = React.ComponentProps<'div'> &
  VariantProps<typeof panelVariants> & { as?: 'div' | 'span' }

export function Panel({
  as: Element = 'div',
  className,
  variant,
  padded,
  ...props
}: PanelProps) {
  return (
    <Element
      className={cn(panelVariants({ variant, padded }), className)}
      {...props}
    />
  )
}
