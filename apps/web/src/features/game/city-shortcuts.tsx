import { ChevronLeft, ChevronRight } from 'lucide-react'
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
  const previousRef = useRef<HTMLButtonElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const [hasOverflow, setHasOverflow] = useState(false)
  const [canScrollBack, setCanScrollBack] = useState(false)
  const [canScrollForward, setCanScrollForward] = useState(false)

  useEffect(() => {
    const viewport = viewportRef.current
    const buttons = buttonsRef.current
    if (!viewport || !buttons) return

    function updateScrollState() {
      if (!viewport || !buttons) return
      const overflowing = buttons.offsetWidth > viewport.clientWidth
      const hasPrevious = overflowing && viewport.scrollLeft > 1
      const hasMore =
        overflowing &&
        viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1

      if (!hasPrevious && previousRef.current === document.activeElement) {
        buttons.querySelector<HTMLButtonElement>('button:first-child')?.focus({
          preventScroll: true,
        })
      }
      if (!hasMore && moreRef.current === document.activeElement) {
        buttons.querySelector<HTMLButtonElement>('button:last-child')?.focus({
          preventScroll: true,
        })
      }
      setHasOverflow(overflowing)
      setCanScrollBack(hasPrevious)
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

  function scrollPage(direction: -1 | 1) {
    const viewport = viewportRef.current
    if (!viewport) return
    viewport.scrollBy({
      left: direction * (viewport.clientWidth - 48),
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
          hasOverflow && 'scroll-px-12',
          (canScrollBack || canScrollForward) &&
            'mask-[linear-gradient(to_right,var(--shortcut-fade-start,black_0px),black_var(--shortcut-start,0px),black_var(--shortcut-end,100%),var(--shortcut-fade-end,black_100%))]',
          canScrollBack &&
            '[--shortcut-fade-start:transparent_2rem] [--shortcut-start:3.5rem]',
          canScrollForward &&
            '[--shortcut-end:calc(100%-3.5rem)] [--shortcut-fade-end:transparent_calc(100%-2rem)]',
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
      {canScrollBack && (
        <div className="pointer-events-none absolute start-0 bottom-0 flex h-16 w-14 items-center">
          <Button
            ref={previousRef}
            variant="outline"
            size="icon"
            className="pointer-events-auto"
            aria-label="Ver opções anteriores da cidade"
            aria-controls={scrollId}
            onClick={() => scrollPage(-1)}
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </Button>
        </div>
      )}
      {canScrollForward && (
        <div className="pointer-events-none absolute end-0 bottom-0 flex h-16 w-14 items-center justify-end">
          <Button
            ref={moreRef}
            variant="outline"
            size="icon"
            className="pointer-events-auto"
            aria-label="Ver mais opções da cidade"
            aria-controls={scrollId}
            onClick={() => scrollPage(1)}
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </Button>
        </div>
      )}
    </div>
  )
}
