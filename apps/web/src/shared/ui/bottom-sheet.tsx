import { useEffect, useId, useRef, type ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { BackButton } from './back-button'
import { Text } from './text'

interface BottomSheetProps {
  open: boolean
  title: string
  hideTitle?: boolean
  eyebrow?: ReactNode
  subtitle?: string
  tabs?: ReactNode
  contentKey?: string
  icon?: ReactNode
  size?: 'content' | 'expanded'
  children: ReactNode
  onClose: () => void
  dismissDisabled?: boolean
  footerRight?: ReactNode
}

export function BottomSheet({
  open,
  title,
  hideTitle = false,
  eyebrow,
  subtitle,
  tabs,
  contentKey,
  icon,
  size = 'content',
  children,
  onClose,
  dismissDisabled,
  footerRight,
}: BottomSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const startedOutside = useRef(false)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    const trigger = document.activeElement
    const parent = trigger?.closest('dialog.bottom-sheet')
    element.showModal()
    back.current?.focus()
    return () => {
      element.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
      else parent?.querySelector<HTMLButtonElement>('footer button')?.focus()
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
            {eyebrow && (
              <Text variant="label-mono" tone="tertiary">
                {eyebrow}
              </Text>
            )}
            <Text
              id={titleId}
              as="h2"
              variant="headline-md"
              className={cn('uppercase', hideTitle && 'sr-only')}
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
        {tabs && <div className="shrink-0 px-3 pt-2">{tabs}</div>}
        <div
          key={contentKey}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          {children}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border)] px-4 py-3">
          <BackButton ref={back} onBack={onClose} disabled={dismissDisabled} />
          {footerRight && (
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              {footerRight}
            </div>
          )}
        </footer>
      </div>
    </dialog>
  )
}
