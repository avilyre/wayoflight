import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it } from 'vitest'
import { CharacterCreation } from './character-creation'

afterEach(cleanup)

function renderCreation() {
  const loader = () => ({
    modelId: 'male-01',
    initialAttributes: { strength: 30, defense: 30, speed: 30 },
    currentCharacterId: null,
  })
  const router = createMemoryRouter(
    [
      {
        path: '/character-creation',
        loader,
        element: <CharacterCreation />,
        children: [{ path: 'details', element: null }],
      },
      { path: '/character-selection', element: <div>Seleção</div> },
    ],
    { initialEntries: ['/character-creation'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

it('switches between base, sword, and bow previews and resets to base when returning from details', async () => {
  renderCreation()

  const baseButton = await screen.findByRole('button', { name: 'Padrão' })
  const swordButton = screen.getByRole('button', { name: 'Espada' })
  const bowButton = screen.getByRole('button', { name: 'Arco' })

  const activePill = () => document.querySelector('[data-preview-pill]')

  expect(baseButton.getAttribute('aria-pressed')).toBe('true')
  expect(baseButton.getAttribute('data-variant')).toBe('solid')
  expect(swordButton.getAttribute('aria-pressed')).toBe('false')
  expect(swordButton.getAttribute('data-variant')).toBe('outline')
  expect(bowButton.getAttribute('aria-pressed')).toBe('false')
  expect(activePill()?.textContent).toBe('Padrão')
  expect(activePill()?.className).toContain('character-pill-enter-initial')
  expect(screen.getByText('Visual padrão (sem arma)')).toBeTruthy()
  expect(
    screen
      .getByRole('img', { name: 'Personagem masculino' })
      .getAttribute('src'),
  ).toBe('/assets/characters/male-01/body.webp')

  fireEvent.click(swordButton)
  expect(swordButton.getAttribute('aria-pressed')).toBe('true')
  expect(swordButton.getAttribute('data-variant')).toBe('solid')
  expect(baseButton.getAttribute('aria-pressed')).toBe('false')
  expect(baseButton.getAttribute('data-variant')).toBe('outline')
  expect(activePill()?.textContent).toBe('Espada')
  expect(activePill()?.className).not.toContain('character-pill-enter-initial')
  expect(screen.getByText('Visual ao equipar: Espada')).toBeTruthy()
  expect(
    screen
      .getByRole('img', { name: 'Personagem masculino com espada' })
      .getAttribute('src'),
  ).toBe('/assets/characters/male-01/body-sword.webp')

  fireEvent.click(bowButton)
  expect(bowButton.getAttribute('aria-pressed')).toBe('true')
  expect(bowButton.getAttribute('data-variant')).toBe('solid')
  expect(swordButton.getAttribute('aria-pressed')).toBe('false')
  expect(activePill()?.textContent).toBe('Arco')
  expect(screen.getByText('Visual ao equipar: Arco')).toBeTruthy()
  expect(
    screen
      .getByRole('img', { name: 'Personagem masculino com arco' })
      .getAttribute('src'),
  ).toBe('/assets/characters/male-01/body-bow.webp')

  fireEvent.click(baseButton)
  expect(baseButton.getAttribute('aria-pressed')).toBe('true')
  expect(activePill()?.textContent).toBe('Padrão')
  expect(screen.getByText('Visual padrão (sem arma)')).toBeTruthy()
  expect(
    screen
      .getByRole('img', { name: 'Personagem masculino' })
      .getAttribute('src'),
  ).toBe('/assets/characters/male-01/body.webp')

  fireEvent.click(swordButton)
  fireEvent.click(screen.getByRole('button', { name: 'Avançar' }))
  await screen.findByRole('textbox', { name: 'Nome do personagem' })

  fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
  const restoredBase = await screen.findByRole('button', { name: 'Padrão' })
  expect(restoredBase.getAttribute('aria-pressed')).toBe('true')
  expect(activePill()?.textContent).toBe('Padrão')
  expect(screen.getByText('Visual padrão (sem arma)')).toBeTruthy()
  expect(
    screen
      .getByRole('img', { name: 'Personagem masculino' })
      .getAttribute('src'),
  ).toBe('/assets/characters/male-01/body.webp')
})
