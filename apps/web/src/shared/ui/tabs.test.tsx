import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Tabs } from './tabs'

it('switches between panels and exposes a disabled third tab', () => {
  render(
    <Tabs.Root defaultValue="resources">
      <Tabs.List aria-label="Atividades">
        <Tabs.Trigger value="resources">Recursos</Tabs.Trigger>
        <Tabs.Trigger value="enemies">Invasão</Tabs.Trigger>
        <Tabs.Trigger value="third" disabled>
          Terceira
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="resources">Folhas</Tabs.Content>
      <Tabs.Content value="enemies">Slime</Tabs.Content>
    </Tabs.Root>,
  )

  expect(screen.getByRole('tablist').getAttribute('aria-label')).toBe(
    'Atividades',
  )
  expect(screen.getByRole('tabpanel').textContent).toBe('Folhas')
  const enemies = screen.getByRole('tab', { name: 'Invasão' })
  fireEvent.mouseDown(enemies, { button: 0, ctrlKey: false })
  const panel = screen.getByRole('tabpanel', { name: 'Invasão' })
  expect(panel.textContent).toBe('Slime')
  expect(enemies.getAttribute('aria-controls')).toBe(panel.id)
  expect(
    screen.getByRole<HTMLButtonElement>('tab', { name: 'Terceira' }).disabled,
  ).toBe(true)
})
