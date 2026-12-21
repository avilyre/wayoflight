import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Text } from './text'

export function FeedbackOverlay({
  heading,
  subtitle = 'Atualização',
  closeLabel,
  children,
  onClose,
  returnFocus,
  mode = 'informative',
}: {
  heading: string
  subtitle?: string
  closeLabel: string
  children: ReactNode
  onClose: () => void
  returnFocus?: HTMLElement
  mode?: 'informative' | 'interactive' | 'temporary'
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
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
      className="feedback-overlay fixed inset-0 m-auto w-[calc(100%-2.5rem)] max-w-sm bg-transparent text-[var(--text-primary)]"
      onCancel={(event) => {
        event.preventDefault()
        if (mode !== 'temporary') onClose()
      }}
      onClick={(event) => {
        if (mode !== 'temporary' && event.target === event.currentTarget)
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
      </div>
      {mode === 'informative' && (
        <button
          type="button"
          onClick={onClose}
          className="absolute inset-0 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-[var(--gold-primary)]"
          aria-label={closeLabel}
        />
      )}
    </dialog>
  )
}
