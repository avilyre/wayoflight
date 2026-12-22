import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { FeedbackOverlay } from './feedback-overlay'
afterEach(cleanup)

function mockDialog() {
  for (const [method, open] of [
    ['showModal', true],
    ['close', false],
  ] as const) {
    Object.defineProperty(HTMLDialogElement.prototype, method, {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = open
      },
    })
  }
}

it.each(['informative', 'interactive'] as const)(
  'shows the shared continuation control in %s mode',
  (mode) => {
    mockDialog()
    const onClose = vi.fn()
    const onInventory = vi.fn()
    render(
      <FeedbackOverlay heading="Recompensas" mode={mode} onClose={onClose}>
        <button onClick={onInventory}>Inventário</button>
      </FeedbackOverlay>,
    )
    const dialog = screen.getByRole('dialog', { name: 'Recompensas' })
    const hint = within(dialog).getByRole('button', {
      name: 'Toque para continuar',
    })
    expect(hint.querySelectorAll('[data-slot="separator"]')).toHaveLength(2)
    const inventory = within(dialog).getByRole('button', { name: 'Inventário' })
    fireEvent.pointerDown(inventory)
    fireEvent.click(inventory)
    expect(onInventory).toHaveBeenCalledOnce()
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(hint)
    expect(onClose).toHaveBeenCalledOnce()
  },
)

it('blocks manual dismissal while pending or temporary', () => {
  mockDialog()
  const onClose = vi.fn()
  const { rerender } = render(
    <FeedbackOverlay heading="Construindo" onClose={onClose} dismissDisabled>
      Conteúdo
    </FeedbackOverlay>,
  )
  const dialog = screen.getByRole('dialog')
  const hint = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Toque para continuar',
  })
  expect(hint.disabled).toBe(true)
  fireEvent.click(hint)
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  rerender(
    <FeedbackOverlay heading="Construindo" mode="temporary" onClose={onClose}>
      Conteúdo
    </FeedbackOverlay>,
  )
  expect(
    screen.queryByRole('button', { name: 'Toque para continuar' }),
  ).toBeNull()
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  fireEvent.pointerDown(dialog)
  fireEvent.click(dialog)
  expect(onClose).not.toHaveBeenCalled()
})
