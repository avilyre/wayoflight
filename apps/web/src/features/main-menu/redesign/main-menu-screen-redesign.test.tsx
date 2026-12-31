import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import rootManifest from '../../../../../../package.json'
import { MainMenuScreenRedesign } from './main-menu-screen-redesign'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MainMenuScreenRedesign', () => {
  it.each([
    ['Entrar', '/login', 'solid'],
    ['Cadastrar', '/register', 'outline'],
  ])(
    'renders the city medallion ornament, navigates with %s, and shows the version',
    (name, path, variant) => {
      const fetch = vi.fn()
      vi.stubGlobal('fetch', fetch)
      const { container } = render(
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<MainMenuScreenRedesign />} />
            <Route path={path} element={<h1>{path}</h1>} />
          </Routes>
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
        container.querySelector('img[src="/assets/city/entrance.webp"]'),
      ).toBeTruthy()
      expect(container.querySelector('svg .character-ring-spin')).toBeTruthy()
      expect(screen.queryAllByRole('link')).toHaveLength(0)

      const button = screen.getByRole('button', { name })
      expect(button.dataset.variant).toBe(variant)
      fireEvent.click(button)
      expect(screen.getByRole('heading', { name: path })).toBeTruthy()
      expect(fetch).not.toHaveBeenCalled()
    },
  )
})
