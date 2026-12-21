import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, type Ref } from 'react'
import { cn } from '@/shared/lib/cn'
import { toast } from 'sonner'
import { Button } from '@/shared/ui/button'
import { CityShortcutButton, type CityShortcut } from './city-shortcut-button'
import { useCityShortcutScroll } from './use-city-shortcut-scroll'

const shortcuts: CityShortcut[] = [
  { name: 'Ranking', image: 'trophy' },
  { name: 'Eventos', image: 'event-calendar' },
  { name: 'Correio', image: 'mail', hasNotification: true },
  { name: 'Conquistas', image: 'star' },
  { name: 'Armazém', image: 'chest' },
]

export function CityShortcuts({
  onAchievements,
}: {
  onAchievements?: () => void
}) {
  const scrollId = useId()
  const {
    viewportRef,
    buttonsRef,
    previousRef,
    moreRef,
    canScrollBack,
    canScrollForward,
    scrollPage,
    scrollFromKeyboard,
    revealFocusedShortcut,
  } = useCityShortcutScroll()
  const hasOverflow = canScrollBack || canScrollForward

  return (
    <div className="relative -mt-1 min-w-0 has-[>:focus-visible]:outline-2 has-[>:focus-visible]:outline-[var(--ring)]">
      <div
        id={scrollId}
        ref={viewportRef}
        role="region"
        aria-label="Opções da cidade"
        tabIndex={hasOverflow ? 0 : undefined}
        data-scroll-back={canScrollBack || undefined}
        data-scroll-forward={canScrollForward || undefined}
        className={cn(
          'city-shortcuts-viewport overflow-x-auto pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          hasOverflow && 'scroll-px-12',
        )}
        onFocus={revealFocusedShortcut}
        onKeyDown={scrollFromKeyboard}
      >
        <div
          ref={buttonsRef}
          className="grid min-w-[22.5rem] grid-cols-5 gap-3"
        >
          {shortcuts.map((shortcut) => (
            <CityShortcutButton
              key={shortcut.image}
              {...shortcut}
              onClick={
                shortcut.image === 'star'
                  ? onAchievements
                  : () =>
                      toast(shortcut.name, { style: { pointerEvents: 'none' } })
              }
            />
          ))}
        </div>
      </div>
      {canScrollBack && (
        <CityShortcutScrollButton
          ref={previousRef}
          direction="back"
          controls={scrollId}
          onClick={() => scrollPage(-1)}
        />
      )}
      {canScrollForward && (
        <CityShortcutScrollButton
          ref={moreRef}
          direction="forward"
          controls={scrollId}
          onClick={() => scrollPage(1)}
        />
      )}
    </div>
  )
}

function CityShortcutScrollButton({
  ref,
  direction,
  controls,
  onClick,
}: {
  ref: Ref<HTMLButtonElement>
  direction: 'back' | 'forward'
  controls: string
  onClick: () => void
}) {
  const back = direction === 'back'
  const Icon = back ? ChevronLeft : ChevronRight
  return (
    <div
      className={cn(
        'pointer-events-none absolute bottom-0 flex h-16 w-14 items-center',
        back ? 'start-0' : 'end-0 justify-end',
      )}
    >
      <Button
        ref={ref}
        variant="outline"
        size="icon"
        className="pointer-events-auto"
        aria-label={
          back ? 'Ver opções anteriores da cidade' : 'Ver mais opções da cidade'
        }
        aria-controls={controls}
        onClick={onClick}
      >
        <Icon aria-hidden="true" className="size-5" />
      </Button>
    </div>
  )
}
