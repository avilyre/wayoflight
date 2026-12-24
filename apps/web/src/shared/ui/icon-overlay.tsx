import type { ReactNode } from 'react'
import { getGameImage } from '@/shared/lib/game-images'

export function IconOverlay({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid place-items-center rounded-[inherit] bg-[var(--surface-recessed)]/75"
    >
      {children}
    </span>
  )
}

export function LockedIconOverlay() {
  return (
    <IconOverlay>
      <img
        src={getGameImage('interface', 'padlock')}
        alt=""
        className="size-3/5 max-w-7 object-contain"
      />
    </IconOverlay>
  )
}
