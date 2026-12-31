import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { CharacterSelection } from './character-selection'

afterEach(cleanup)

function renderSelection(hasCharacter: boolean) {
  const router = createMemoryRouter(
    [
      {
        path: '/character-selection',
        element: (
          <CharacterSelection
            hasCharacter={hasCharacter}
            card={
              <button type="button">
                {hasCharacter ? 'Gaelian' : 'Criar Personagem'}
              </button>
            }
          />
        ),
      },
      { path: '/character-creation', element: <h1>Criação</h1> },
      { path: '/login', element: <h1>Login</h1> },
    ],
    { initialEntries: ['/character-selection'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('CharacterSelection', () => {
  it('shows Novo personagem button below the card when a character exists', async () => {
    const router = renderSelection(true)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Caminho da Luz' }),
    ).toBeTruthy()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Selecionar personagem' }),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()

    const newCharacter = screen.getByRole('button', { name: 'Novo personagem' })
    fireEvent.click(newCharacter)
    await screen.findByRole('heading', { name: 'Criação' })
    expect(router.state.location.pathname).toBe('/character-creation')
  })

  it('hides Novo personagem button when no character exists', () => {
    renderSelection(false)

    expect(
      screen.getByRole('button', { name: 'Criar Personagem' }),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Novo personagem' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()
  })
})
