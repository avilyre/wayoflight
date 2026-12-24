import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Battle } from './combat-api'
import { CombatActions } from './combat-actions'

const skills: NonNullable<Battle['skills']> = [
  {
    id: 'power_strike',
    level: 1,
    cooldown: 2,
    upgrade: 3,
    remaining: 0,
    available: true,
  },
]

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
})

it('allows inspecting skill details via long-press and Shift+Enter off-turn without activating the skill', () => {
  vi.useFakeTimers()
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    },
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute('open')
    },
  })

  const onSkill = vi.fn()
  const { rerender } = render(
    <CombatActions
      ready={false}
      chance={50}
      skills={skills}
      masteryLevel={1}
      onAttack={vi.fn()}
      onFlee={vi.fn()}
      onSkill={onSkill}
    />,
  )

  const button = screen.getByRole('button', {
    name: 'Golpe Poderoso',
  }) as HTMLButtonElement
  button.setPointerCapture = vi.fn()
  expect(button.disabled).toBe(false)
  expect(button.getAttribute('aria-disabled')).toBe('true')
  expect(button.getAttribute('data-skill-available')).toBe('false')

  // Pressing off-turn and releasing after ready flips must not accidentally cast.
  fireEvent.pointerDown(button, {
    isPrimary: true,
    button: 0,
    pointerId: 1,
    clientX: 10,
    clientY: 10,
  })
  rerender(
    <CombatActions
      ready={true}
      chance={50}
      skills={skills}
      masteryLevel={1}
      onAttack={vi.fn()}
      onFlee={vi.fn()}
      onSkill={onSkill}
    />,
  )
  fireEvent.pointerUp(button, { pointerId: 1 })
  fireEvent.click(button, { detail: 1 })
  expect(onSkill).not.toHaveBeenCalled()

  // Back off-turn: long-press still opens skill details.
  rerender(
    <CombatActions
      ready={false}
      chance={50}
      skills={skills}
      masteryLevel={1}
      onAttack={vi.fn()}
      onFlee={vi.fn()}
      onSkill={onSkill}
    />,
  )
  fireEvent.pointerDown(button, {
    isPrimary: true,
    button: 0,
    pointerId: 2,
    clientX: 10,
    clientY: 10,
  })
  act(() => {
    vi.advanceTimersByTime(500)
  })
  expect(
    screen.getByRole('dialog', { name: 'Golpe Poderoso', hidden: true }),
  ).not.toBeNull()
  expect(onSkill).not.toHaveBeenCalled()
})
