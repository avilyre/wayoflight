import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './button'

type ConfirmationModalProps = {
  open: boolean
  title: string
  children: ReactNode
  cancelLabel: string
  danger?: boolean
  confirmVariant?: 'solid' | 'outline'
  loading?: boolean
  loadingLabel?: string
  onCancel: () => void
} & (
  | { confirmLabel: string; onConfirm: () => void }
  | { confirmLabel?: never; onConfirm?: never }
)

export function ConfirmationModal({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel,
  danger,
  confirmVariant = 'solid',
  loading,
  loadingLabel,
  onConfirm,
  onCancel,
}: ConfirmationModalProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const outside = useRef(false)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const element = dialog.current
    if (!element || !open) return
    const previous = document.activeElement
    element.showModal()
    cancel.current?.focus()
    return () => {
      element.close()
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus()
    }
  }, [open])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-[var(--rounded-xl)] border border-[var(--border)] bg-[var(--panel-background)] text-[var(--text-primary)] shadow-[var(--shadow-elevated)] backdrop:bg-[var(--bottom-sheet-overlay)]"
      onCancel={(event) => {
        event.preventDefault()
        if (!loading) onCancel()
      }}
      onPointerDown={(event) => {
        outside.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (outside.current && event.target === event.currentTarget && !loading)
          onCancel()
        outside.current = false
      }}
    >
      <div className="space-y-4 p-5">
        <h2
          id={titleId}
          className="text-lg font-semibold text-[var(--text-heading)]"
        >
          {title}
        </h2>
        <div id={descriptionId}>{children}</div>
        <div className="flex justify-end gap-2">
          <Button
            ref={cancel}
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          {confirmLabel !== undefined && (
            <Button
              type="button"
              variant={confirmVariant}
              className={
                danger
                  ? confirmVariant === 'outline'
                    ? 'border-[var(--danger)]'
                    : '[--button-background:var(--danger)] [--button-background-hover:var(--danger)] [--button-background-active:var(--danger)] [--button-foreground:var(--text-primary)]'
                  : undefined
              }
              onClick={onConfirm}
              loading={loading}
              loadingLabel={loadingLabel}
            >
              {confirmLabel}
            </Button>
          )}
        </div>
      </div>
    </dialog>
  )
}
