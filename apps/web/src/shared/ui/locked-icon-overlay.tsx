import { getGameImage } from '@/shared/lib/game-images'

export function LockedIconOverlay() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid place-items-center rounded-[inherit] bg-[var(--surface-recessed)]/75"
    >
      <img
        src={getGameImage('interface', 'padlock')}
        alt=""
        className="size-3/5 max-w-7 object-contain"
      />
    </span>
  )
}
