import { ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { CityShortcutButton, type CityShortcut } from './city-shortcut-button'

const shortcuts: CityShortcut[] = [
  { name: 'Ranking', image: 'trophy' },
  { name: 'Eventos', image: 'event-calendar' },
  { name: 'Correio', image: 'mail', hasNotification: true },
  { name: 'Conquistas', image: 'star' },
  { name: 'Armazém', image: 'chest' },
]

export function CityShortcuts() {
  const scrollId = useId()
  const viewportRef = useRef<HTMLDivElement>(null)
  const buttonsRef = useRef<HTMLDivElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const [hasOverflow, setHasOverflow] = useState(false)
  const [canScrollForward, setCanScrollForward] = useState(false)

  useEffect(() => {
    const viewport = viewportRef.current
    const buttons = buttonsRef.current
    if (!viewport || !buttons) return

    function updateScrollState() {
      if (!viewport || !buttons) return
      const overflowing = buttons.offsetWidth > viewport.clientWidth
      const hasMore =
        overflowing &&
        viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1

      if (!hasMore && moreRef.current === document.activeElement) {
        buttons.querySelector<HTMLButtonElement>('button:last-child')?.focus({
          preventScroll: true,
        })
      }
      setHasOverflow(overflowing)
      setCanScrollForward(hasMore)
    }

    const observer = new ResizeObserver(updateScrollState)
    observer.observe(viewport)
    observer.observe(buttons)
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
    <div className="relative -mt-1 min-w-0 has-[>:focus-visible]:outline-2 has-[>:focus-visible]:outline-[var(--ring)]">
      <div
        id={scrollId}
        ref={viewportRef}
        role="region"
        aria-label="Opções da cidade"
        tabIndex={hasOverflow ? 0 : undefined}
        className={cn(
          'overflow-x-auto pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          hasOverflow && 'scroll-pe-12',
          canScrollForward &&
            'mask-[linear-gradient(to_right,black_calc(100%-3.5rem),transparent_calc(100%-2rem))]',
        )}
        onFocus={(event) => {
          if (event.target instanceof HTMLButtonElement) {
            event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
          }
        }}
      >
        <div
          ref={buttonsRef}
          className="grid min-w-[22.5rem] grid-cols-5 gap-3"
        >
          {shortcuts.map((shortcut) => (
            <CityShortcutButton key={shortcut.image} {...shortcut} />
          ))}
        </div>
      </div>
      {canScrollForward && (
        <div className="pointer-events-none absolute end-0 bottom-0 flex h-16 w-14 items-center justify-end">
          <Button
            ref={moreRef}
            variant="outline"
            size="icon"
            className="pointer-events-auto"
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
