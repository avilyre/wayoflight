import * as React from 'react'
import { cn } from '@/shared/lib/cn'

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'w-full h-11 rounded-[var(--rounded)] border border-[var(--border)] bg-[var(--input-background)] px-4 text-sm text-[var(--input-foreground)] placeholder:text-[var(--input-placeholder)] outline-none transition-colors focus-visible:border-[var(--border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]/60',
        className,
      )}
      {...props}
    />
  )
}
