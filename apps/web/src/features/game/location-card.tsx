import { Link } from 'react-router'
import { cn } from '@/shared/lib/cn'
import { resolveGameImage } from '@/shared/lib/game-images'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'
import type { LocationArtwork } from './city-content'

export function LocationCard({
  image,
  title,
  description,
  icon,
  iconPosition = 'top',
  titleClassName,
  className,
  to,
  onClick,
}: LocationArtwork & {
  iconPosition?: 'left' | 'top'
  titleClassName?: string
  className?: string
  to?: string
  onClick?: () => void
}) {
  const frame = cn(
    'relative isolate flex min-w-0 items-end overflow-hidden rounded-[var(--rounded-lg)] border border-[var(--border)] bg-[var(--panel-background)]',
    className,
  )
  const content = (
    <>
      <img
        src={resolveGameImage(image)}
        alt=""
        loading={to ? 'eager' : 'lazy'}
        className="absolute inset-0 -z-20 size-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
      />
      <div
        aria-hidden="true"
        className={cn(
          'absolute inset-0 -z-10 bg-linear-to-t from-[var(--city-shade)]/80 to-transparent',
          icon ? 'via-[var(--city-shade)]/55' : 'via-[var(--city-shade)]/20',
        )}
      />
      <div
        className={cn(
          'flex min-w-0 items-start gap-3 px-4 py-4',
          iconPosition === 'top' && 'flex-col',
          !icon && 'px-6',
        )}
      >
        {icon && (
          <Panel
            variant="muted"
            padded={false}
            className="grid size-12 shrink-0 place-items-center rounded-[var(--rounded-md)]"
          >
            <img
              src={resolveGameImage(icon)}
              alt=""
              className="size-10 object-contain"
            />
          </Panel>
        )}
        <div className="min-w-0">
          <Text
            as={to || onClick ? 'span' : 'h3'}
            variant="headline-md"
            className={cn('block leading-tight', titleClassName)}
          >
            {title}
          </Text>
          <Text
            as="span"
            variant="body-sm"
            tone="primary"
            className="mt-1 block text-balance"
          >
            {description}
          </Text>
        </div>
      </div>
    </>
  )
  return to ? (
    <Link
      to={to}
      className={cn(
        frame,
        'group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]',
      )}
    >
      {content}
    </Link>
  ) : onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        frame,
        'group cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]',
      )}
    >
      {content}
    </button>
  ) : (
    <article className={frame}>{content}</article>
  )
}
