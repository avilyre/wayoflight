import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import {
  CombatImpactAnnouncement,
  CombatImpactLayer,
} from './combat-impact-layer'
import type { ImpactBatch } from './combat-impacts'

afterEach(cleanup)

it('announces player and enemy damage in pt-BR while ignoring initiative effects', () => {
  const batch: ImpactBatch = {
    id: 'battle-1:2',
    impacts: [
      { target: 'initiative', pattern: 'shield', delay: 0 },
      { target: 'player', pattern: 'ripple', amount: 2.5, delay: 0 },
      { target: 'enemy', pattern: 'slash', amount: 4, delay: 160 },
    ],
  }
  const { rerender } = render(<CombatImpactAnnouncement batch={batch} />)
  const status = screen.getByRole('status')
  expect(status.textContent).toBe('Dano recebido: 2,5. Dano causado: 4')
  const firstChild = status.firstElementChild

  rerender(<CombatImpactAnnouncement batch={{ ...batch, id: 'battle-1:3' }} />)
  expect(status.textContent).toBe('Dano recebido: 2,5. Dano causado: 4')
  expect(status.firstElementChild).not.toBe(firstChild)

  rerender(
    <CombatImpactAnnouncement
      batch={{
        id: 'battle-1:4',
        impacts: [{ target: 'initiative', pattern: 'shield', delay: 0 }],
      }}
    />,
  )
  expect(status.textContent).toBe('')
})

it('omits rings for initiative impacts and renders formatted damage numbers for targets', () => {
  const batch: ImpactBatch = {
    id: 'battle-1:1',
    impacts: [
      { target: 'initiative', pattern: 'shield', delay: 0 },
      { target: 'enemy', pattern: 'point', amount: 7.5, delay: 160, offset: 1 },
    ],
  }
  const { container } = render(
    <>
      <CombatImpactLayer batch={batch} target="initiative" />
      <CombatImpactLayer batch={batch} target="enemy" />
    </>,
  )
  const initiative = container.querySelector('[data-target="initiative"]')
  const enemy = container.querySelector('[data-target="enemy"]')
  expect(initiative?.querySelector('.combat-impact-ring')).toBeNull()
  expect(enemy?.querySelector('.combat-impact-ring')).not.toBeNull()
  expect(enemy?.textContent).toBe('−7,5')
})
