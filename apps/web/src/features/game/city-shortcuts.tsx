import { ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { CityShortcutBadge, type CityShortcut } from './city-shortcut-badge'

const shortcuts: CityShortcut[] = [
  { name: 'Ranking', image: 'trophy', detail: '#--' },
  { name: 'Eventos', image: 'event-calendar' },
  { name: 'Correio', image: 'mail' },
  { name: 'Conquistas', image: 'star' },
  { name: 'Armazém', image: 'chest' },
]

export function CityShortcuts() {
  const scrollId = useId()
  const viewportRef = useRef<HTMLDivElement>(null)
  const badgesRef = useRef<HTMLDivElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const [hasOverflow, setHasOverflow] = useState(false)
  const [canScrollForward, setCanScrollForward] = useState(false)

  useEffect(() => {
    const viewport = viewportRef.current
    const badges = badgesRef.current
    if (!viewport || !badges) return

    function updateScrollState() {
      if (!viewport || !badges) return
      const overflowing = badges.offsetWidth > viewport.clientWidth
      const hasMore =
        overflowing &&
        viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1

      if (!hasMore && moreRef.current === document.activeElement) {
        badges.querySelector<HTMLButtonElement>('button:last-child')?.focus({
          preventScroll: true,
        })
      }
      setHasOverflow(overflowing)
      setCanScrollForward(hasMore)
    }

    const observer = new ResizeObserver(updateScrollState)
    observer.observe(viewport)
    observer.observe(badges)
    viewport.addEventListener('scroll', updateScrollState, { passive: true })
    return () => {
      observer.disconnect()
      viewport.removeEventListener('scroll', updateScrollState)
    }
  }, [])

  function scrollForward() {
    const viewport = viewportRef.current
    if (!viewport) return
    viewport.scrollBy({
      left: viewport.clientWidth - 48,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  }

  return (
    <div className="relative min-w-0">
      <div
        id={scrollId}
        ref={viewportRef}
        role="region"
        aria-label="Opções da cidade"
        tabIndex={hasOverflow ? 0 : undefined}
        className={cn(
          'overflow-x-auto focus-visible:outline-2 focus-visible:outline-[var(--ring)]',
          hasOverflow && 'scroll-pe-12 pe-12',
        )}
        onFocus={(event) => {
          if (event.target instanceof HTMLButtonElement) {
            event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          }
        }}
      >
        <div ref={badgesRef} className="flex w-max gap-2 p-1">
          {shortcuts.map((shortcut) => (
            <CityShortcutBadge key={shortcut.image} {...shortcut} />
          ))}
        </div>
      </div>
      {canScrollForward && (
        <div className="pointer-events-none absolute end-0 top-0 flex h-12 w-14 items-center justify-end bg-linear-to-r from-transparent to-[var(--background)]">
          <Button
            ref={moreRef}
            variant="outline"
            size="icon"
            className="pointer-events-auto bg-[var(--background)]"
            aria-label="Ver mais opções da cidade"
            aria-controls={scrollId}
            onClick={scrollForward}
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </Button>
        </div>
      )}
    </div>
  )
}
