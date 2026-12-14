import { useEffect, useId, useRef, type ReactNode } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import { cn } from '@/shared/lib/cn'
import { Button } from './button'
import { Text } from './text'

interface BottomSheetProps {
  open: boolean
  title: string
  subtitle?: string
  icon?: ReactNode
  size?: 'content' | 'expanded'
  children: ReactNode
  onClose: () => void
  dismissDisabled?: boolean
}

export function BottomSheet({
  open,
  title,
  subtitle,
  icon,
  size = 'content',
  children,
  onClose,
  dismissDisabled,
}: BottomSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const startedOutside = useRef(false)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    const trigger = document.activeElement
    element.showModal()
    back.current?.focus()
    return () => {
      element.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [open])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className={cn(
        'bottom-sheet border border-[var(--border)] bg-[var(--panel-background)] text-[var(--text-primary)] shadow-[var(--shadow-elevated)]',
        size === 'expanded' && 'bottom-sheet-expanded',
      )}
      onCancel={(event) => {
        event.preventDefault()
        if (!dismissDisabled) onClose()
      }}
      onPointerDown={(event) => {
        startedOutside.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (
          startedOutside.current &&
          event.target === event.currentTarget &&
          !dismissDisabled
        )
          onClose()
        startedOutside.current = false
      }}
    >
      <div className="flex h-full max-h-[inherit] min-h-0 flex-col">
        <header className="flex shrink-0 items-center gap-3 border-b border-[var(--border)] p-4">
          {icon}
          <div className="min-w-0">
            <Text
              id={titleId}
              as="h2"
              variant="headline-md"
              className="uppercase"
            >
              {title}
            </Text>
            {subtitle && (
              <Text variant="body-sm" className="wrap-anywhere">
                {subtitle}
              </Text>
            )}
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
        <footer className="shrink-0 border-t border-[var(--border)] px-4 py-3">
          <Button
            ref={back}
            variant="outline"
            size="icon-lg"
            aria-label="Voltar"
            disabled={dismissDisabled}
            onClick={onClose}
          >
            <img
              src={getGameImage('interface', 'arrow-left')}
              alt=""
              className="size-6"
            />
          </Button>
        </footer>
      </div>
    </dialog>
  )
}
