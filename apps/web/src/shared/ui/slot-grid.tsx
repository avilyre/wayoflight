import type { ReactNode } from 'react'

export function SlotGrid({
  labelledBy,
  children,
}: {
  labelledBy: string
  children: ReactNode
}) {
  return (
    <ul
      aria-labelledby={labelledBy}
      className="grid w-full max-w-[calc(20rem+4*var(--spacing-base))] grid-cols-5 justify-start gap-[var(--spacing-base)]"
    >
      {children}
    </ul>
  )
}
