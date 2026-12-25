import { resolveGameImage } from '@/shared/lib/game-images'
import '@/shared/redesign/redesign-tokens.css'

export function LocationCardRedesign({
  image,
  title,
  description,
  onClick,
}: {
  image: string
  title: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative isolate flex aspect-[1.06/1] min-h-[10rem] w-full min-w-0 cursor-pointer flex-col justify-end overflow-hidden rounded-[var(--rd-location-radius)] border border-[var(--rd-border)] bg-[var(--rd-canvas-solid)] text-left shadow-[var(--rd-card-shadow)] outline-none transition-colors hover:border-[var(--rd-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--rd-ring)]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--rd-canvas-solid)]"
    >
      <img
        src={resolveGameImage(image)}
        alt=""
        loading="lazy"
        className="absolute inset-0 -z-20 size-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
      />
      <span
        aria-hidden="true"
        className="rd-location-scrim pointer-events-none absolute inset-0 -z-10"
      />
      <span className="relative z-10 block px-3.5 pt-10 pb-3.5">
        <span className="block font-[family-name:var(--font-display)] text-[1.1875rem] leading-tight font-bold tracking-[0.02em] text-[var(--rd-text-heading)] uppercase">
          {title}
        </span>{' '}
        <span className="mt-1 block text-[0.84375rem] leading-[1.32] text-balance text-[var(--rd-text-primary)]">
          {description}
        </span>
      </span>
    </button>
  )
}
