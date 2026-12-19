import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { GameEffectsProvider, useGameEffects } from './game-effects'

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover')
})

function Controls() {
  const play = useGameEffects()
  return (
    <>
      <button onClick={() => play?.('damage')}>Damage</button>
      <button onClick={() => play?.('heal')}>Heal</button>
    </>
  )
}

it('restarts one effect, preserves other effects and clears the layer on unmount', () => {
  // jsdom has no visual top layer or CSS animations.
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value: vi.fn(),
  })
  const { unmount } = render(
    <GameEffectsProvider>
      <Controls />
    </GameEffectsProvider>,
  )
  const damage = () => document.querySelector('[data-effect="damage"]')
  const heal = () => document.querySelector('[data-effect="heal"]')
  const playDamage = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Damage' }))

  playDamage()
  const previousDamage = damage()
  expect(previousDamage).not.toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Heal' }))
  const activeHeal = heal()
  expect(activeHeal).not.toBeNull()
  playDamage()
  expect(damage()).not.toBe(previousDamage)
  expect(previousDamage?.isConnected).toBe(false)
  expect(heal()).toBe(activeHeal)
  unmount()
  expect(document.querySelector('.game-effects-layer')).toBeNull()
})
