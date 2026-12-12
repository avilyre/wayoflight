import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import rootManifest from '../../../../../package.json'
import { MainMenuScreen } from './main-menu-screen'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('renders the menu with auth links and the workspace version', () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  render(
    <MemoryRouter>
      <MainMenuScreen />
    </MemoryRouter>,
  )

  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Caminho da Luz',
  )
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
    'Menu principal',
  )
  expect(screen.getByText(`v${rootManifest.version}`)).toBeTruthy()

  expect(
    screen.getByRole('link', { name: 'Entrar' }).getAttribute('href'),
  ).toBe('/login')
  expect(
    screen.getByRole('link', { name: 'Cadastrar' }).getAttribute('href'),
  ).toBe('/register')
  expect(fetch).not.toHaveBeenCalled()
})
