import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import rootManifest from '../../../../../package.json'
import { MainMenuScreen } from './main-menu-screen'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('renders the menu with inactive actions and the workspace version', () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  render(<MainMenuScreen />)

  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Caminho da Luz',
  )
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(
    'Menu principal',
  )
  expect(screen.getByText(`v${rootManifest.version}`)).toBeTruthy()

  for (const name of ['Entrar', 'Cadastrar']) {
    const button = screen.getByRole<HTMLButtonElement>('button', { name })
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
  }
  expect(fetch).not.toHaveBeenCalled()
})
