import { useEffect, useId, useRef, type ReactNode } from 'react'
import { ContinueHint } from './continue-hint'
import { Text } from './text'

export function FeedbackOverlay({
  heading,
  subtitle = 'Atualização',
  dismissDisabled = false,
  children,
  onClose,
  returnFocus,
  mode = 'informative',
}: {
  heading: string
  subtitle?: string
  dismissDisabled?: boolean
  children: ReactNode
  onClose: () => void
  returnFocus?: HTMLElement
  mode?: 'informative' | 'interactive' | 'temporary'
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const canDismiss = mode !== 'temporary' && !dismissDisabled
  useEffect(() => {
    const element = dialog.current
    if (!element) return
    const previousFocus = document.activeElement
    element.showModal()
    return () => {
      element.close()
      const target = returnFocus ?? previousFocus
      if (target instanceof HTMLElement && target.isConnected) target.focus()
      const dialogs = [...document.querySelectorAll('dialog[open]')]
      const parent = dialogs.at(-1)
      if (parent && !parent.contains(document.activeElement))
        parent
          .querySelector<HTMLElement>('[data-feedback-focus], header button')
          ?.focus()
      else if (!parent && document.activeElement === document.body)
        document
          .querySelector<HTMLElement>('[aria-label="Painel do jogador"] button')
          ?.focus()
    }
  }, [returnFocus])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      className="feedback-overlay fixed inset-0 m-auto w-[calc(100%-2.5rem)] max-w-sm bg-transparent text-[var(--text-primary)] [&_button:disabled]:pointer-events-auto"
      onCancel={(event) => {
        event.preventDefault()
        if (canDismiss) onClose()
      }}
      onPointerDown={(event) => {
        pointerStart.current = { x: event.clientX, y: event.clientY }
      }}
      onPointerCancel={() => {
        pointerStart.current = null
      }}
      onClick={(event) => {
        const start = pointerStart.current
        pointerStart.current = null
        if (
          !canDismiss ||
          !start ||
          !(event.target instanceof Element) ||
          event.target.closest(
            'button, a, input, select, textarea, [role="button"]',
          )
        )
          return

        if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 8)
          onClose()
      }}
    >
      <div className="px-5 py-4 text-center">
        <Text as="span" variant="label-mono" tone="tertiary" className="block">
          {subtitle}
        </Text>
        <Text
          as="h2"
          id={title}
          variant="headline-md"
          tone="secondary"
          className="block"
        >
          {heading}
        </Text>
        {children}
        {mode !== 'temporary' && (
          <ContinueHint onContinue={onClose} disabled={!canDismiss} />
        )}
      </div>
    </dialog>
  )
}
