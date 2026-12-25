import { cn } from '@/shared/lib/cn'
import { resolveGameImage } from '@/shared/lib/game-images'
import type { LocationArtwork } from '../city-content'
import '@/shared/redesign/redesign-tokens.css'

export function CityInteriorCardRedesign({
  image,
  title,
  description,
  icon,
  iconPosition = 'top',
  className,
  onClick,
}: LocationArtwork & {
  iconPosition?: 'left' | 'top'
  className?: string
  onClick?: () => void
}) {
  const frame = cn(
    'relative isolate flex min-w-0 items-end overflow-hidden rounded-[var(--rd-location-radius)] border border-[var(--rd-border)] bg-[var(--rd-canvas-solid)] shadow-[var(--rd-card-shadow)] transition-colors',
    className,
  )

  const HeadingTag = onClick ? 'span' : 'h3'

  const content = (
    <>
      <img
        src={resolveGameImage(image)}
        alt=""
        loading="lazy"
        className="absolute inset-0 -z-20 size-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
      />
      <span
        aria-hidden="true"
        className="rd-interior-card-scrim pointer-events-none absolute inset-0 -z-10"
      />
      <div
        className={cn(
          'relative z-10 flex w-full min-w-0 gap-3 px-4 py-4',
          iconPosition === 'top' ? 'flex-col items-start' : 'items-center',
        )}
      >
        {icon && (
          <span
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-[var(--rd-shortcut-radius)] border border-[var(--rd-border)] bg-[var(--rd-icon-badge-bg)] shadow-[var(--shadow-soft)]"
          >
            <img
              src={resolveGameImage(icon)}
              alt=""
              className="size-9 object-contain"
            />
          </span>
        )}
        <div className="min-w-0">
          <HeadingTag className="block font-[family-name:var(--font-display)] text-[1.1875rem] leading-tight font-bold tracking-[0.02em] text-[var(--rd-text-heading)] uppercase">
            {title}
          </HeadingTag>{' '}
          <span className="mt-1 block text-[0.84375rem] leading-[1.35] text-balance text-[var(--rd-text-primary)]">
            {description}
          </span>
        </div>
      </div>
    </>
  )

  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        frame,
        'group cursor-pointer text-left outline-none hover:border-[var(--rd-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--rd-ring)]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--rd-canvas-solid)]',
      )}
    >
      {content}
    </button>
  ) : (
    <article className={frame}>{content}</article>
  )
}
