import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, type Ref } from 'react'
import { toast } from 'sonner'
import { getGameImage, type gameImages } from '@/shared/lib/game-images'
import { Button } from '@/shared/ui/button'
import { useCityShortcutScroll } from './use-city-shortcut-scroll'

type ShortcutItem = {
  name: string
  image: (typeof gameImages.interface)[number]
}

const shortcuts: readonly ShortcutItem[] = [
  { name: 'Construção', image: 'craft-table' },
  { name: 'Ranking', image: 'trophy' },
  { name: 'Eventos', image: 'event-calendar' },
  { name: 'Correio', image: 'mail' },
  { name: 'Conquistas', image: 'star' },
  { name: 'Armazém', image: 'chest' },
]

export function CityShortcuts({
  onCrafting,
  onMail,
  onAchievements,
  hasUnreadMail = false,
}: {
  onCrafting?: () => void
  onMail?: () => void
  onAchievements?: () => void
  hasUnreadMail?: boolean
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
    <div className="flex min-w-0 items-center gap-2">
      {canScrollBack && (
        <ShortcutScrollArrow
          ref={previousRef}
          direction="back"
          controls={scrollId}
          onClick={() => scrollPage(-1)}
        />
      )}

      <div
        id={scrollId}
        ref={viewportRef}
        role="region"
        aria-label="Opções da cidade"
        tabIndex={hasOverflow ? 0 : undefined}
        data-scroll-back={canScrollBack || undefined}
        data-scroll-forward={canScrollForward || undefined}
        className="city-shortcuts-viewport min-w-0 flex-1 overflow-x-auto pt-1.5 pr-1 pb-0.5 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-[var(--ring)] [&::-webkit-scrollbar]:hidden"
        onFocus={revealFocusedShortcut}
        onKeyDown={scrollFromKeyboard}
      >
        <div
          ref={buttonsRef}
          className="grid min-w-[26.5rem] grid-cols-6 gap-2"
        >
          {shortcuts.map((shortcut) => {
            const hasNotification = shortcut.image === 'mail' && hasUnreadMail
            return (
              <button
                key={shortcut.image}
                type="button"
                aria-description={
                  hasNotification ? 'Nova notificação' : undefined
                }
                onClick={
                  shortcut.image === 'craft-table'
                    ? onCrafting
                    : shortcut.image === 'mail'
                      ? onMail
                      : shortcut.image === 'star'
                        ? onAchievements
                        : () =>
                            toast(shortcut.name, {
                              style: { pointerEvents: 'none' },
                            })
                }
                className="relative flex h-[4.25rem] min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-[var(--shortcut-radius)] border border-[var(--border)] bg-[var(--shortcut-bg)] px-0.5 py-1.5 text-[0.6875rem] font-medium text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--shortcut-bg-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]/70 min-[420px]:text-xs"
              >
                <img
                  src={getGameImage('interface', shortcut.image)}
                  alt=""
                  className="size-7.5 shrink-0 object-contain"
                />
                <span className="max-w-full truncate leading-tight">
                  {shortcut.name}
                </span>
                {hasNotification && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-1 -right-1 size-2.5 rounded-full bg-[var(--notification)]"
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {canScrollForward && (
        <ShortcutScrollArrow
          ref={moreRef}
          direction="forward"
          controls={scrollId}
          onClick={() => scrollPage(1)}
        />
      )}
    </div>
  )
}

function ShortcutScrollArrow({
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
    <Button
      ref={ref}
      type="button"
      variant="outline"
      size="icon"
      aria-label={
        back ? 'Ver opções anteriores da cidade' : 'Ver mais opções da cidade'
      }
      aria-controls={controls}
      onClick={onClick}
      className="mt-1 bg-[var(--shortcut-bg)] text-[var(--text-heading)] hover:bg-[var(--shortcut-bg-hover)]"
    >
      <Icon aria-hidden="true" className="size-4.5" strokeWidth={2} />
    </Button>
  )
}
