import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ConfirmationModal } from './confirmation-modal'

beforeEach(() => {
  vi.stubGlobal('HTMLDialogElement', window.HTMLDialogElement)
  const prototype = HTMLDialogElement.prototype
  Object.defineProperty(prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true
    },
  })
  Object.defineProperty(prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false
    },
  })
})

afterEach(() => vi.unstubAllGlobals())

it('exposes the title and content with exactly two actions, then restores focus', () => {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  const content = (open: boolean) => (
    <>
      <button type="button">Trigger</button>
      <ConfirmationModal
        open={open}
        title="Confirm change"
        confirmLabel="Confirm"
        cancelLabel="Cancel"
        onConfirm={onConfirm}
        onCancel={onCancel}
      >
        This change is permanent.
      </ConfirmationModal>
    </>
  )
  const { rerender } = render(content(false))
  const trigger = screen.getByRole('button', { name: 'Trigger' })
  trigger.focus()
  rerender(content(true))
  const dialog = screen.getByRole('dialog', {
    name: 'Confirm change',
    description: 'This change is permanent.',
  })
  const [cancel, confirm] = Array.from(dialog.querySelectorAll('button'))
  expect(cancel?.dataset.variant).toBe('outline')
  expect(confirm?.dataset.variant).toBe('solid')
  expect(document.activeElement).toBe(cancel)
  fireEvent.click(confirm!)
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(onConfirm).toHaveBeenCalledOnce()
  expect(onCancel).toHaveBeenCalledOnce()
  rerender(content(false))
  expect(document.activeElement).toBe(trigger)
})

it('blocks both actions and dismissal while accepting confirmation', () => {
  const callback = vi.fn()
  render(
    <ConfirmationModal
      open
      loading
      title="Confirm change"
      confirmLabel="Confirm"
      cancelLabel="Cancel"
      onConfirm={callback}
      onCancel={callback}
    >
      This change is permanent.
    </ConfirmationModal>,
  )
  const dialog = screen.getByRole('dialog')
  for (const button of dialog.querySelectorAll('button')) {
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
  }
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  fireEvent.pointerDown(dialog)
  fireEvent.click(dialog)
  expect(callback).not.toHaveBeenCalled()
})
