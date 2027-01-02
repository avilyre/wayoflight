import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Character } from '@/shared/lib/character'
import { CityInterior } from './city-interior'
import { GamePlayerContext } from './game-player'

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('HTMLDialogElement', window.HTMLDialogElement)
  for (const [name, open] of [
    ['showModal', true],
    ['close', false],
  ] as const) {
    Object.defineProperty(HTMLDialogElement.prototype, name, {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = open
      },
    })
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const player: Character = {
  id: 'char-1',
  name: 'Gaelian',
  modelId: 'male-01',
  level: 6,
  experience: 18,
  experienceForNextLevel: 120,
  gold: 268,
  currentHp: 120,
  maxHp: 120,
  strength: 18,
  defense: 14,
  speed: 15,
  baseAttributes: { strength: 18, defense: 14, speed: 15 },
  inventory: [],
  equipment: { weapon: null, armor: null },
  inventoryCapacity: 10,
  achievementsRevision: 0,
  inventoryRevision: 0,
}

describe('CityInterior', () => {
  it('renders hero, back link, shortcuts with achievements action, and city cards', async () => {
    const openAchievements = vi.fn()
    const router = createMemoryRouter(
      [
        {
          path: '/game/city',
          loader: () => ({ cityStatus: { mail: { hasUnread: true } } }),
          element: (
            <GamePlayerContext.Provider
              value={{
                player,
                applyCharacter: vi.fn(),
                openAchievements,
              }}
            >
              <CityInterior />
            </GamePlayerContext.Provider>
          ),
        },
        { path: '/game/entrance', element: <h1>Entrada da cidade</h1> },
        { path: '/game/city/market', element: <h1>Mercado</h1> },
      ],
      { initialEntries: ['/game/city'] },
    )

    const { container } = render(<RouterProvider router={router} />)

    expect(
      await screen.findByRole('heading', { name: 'Vila de Oakhaven' }),
    ).toBeTruthy()
    expect(
      container.querySelector('img[src="/assets/city/entrance.webp"]'),
    ).toBeTruthy()

    const shortcuts = screen.getByRole('region', { name: 'Opções da cidade' })
    expect(within(shortcuts).getAllByRole('button')).toHaveLength(6)
    expect(
      within(shortcuts).getAllByRole('button')[0]?.textContent?.trim(),
    ).toBe('Construção')
    expect(
      within(shortcuts)
        .getByRole('button', { name: 'Correio' })
        .getAttribute('aria-description'),
    ).toBe('Nova notificação')
    fireEvent.click(
      within(shortcuts).getByRole('button', { name: 'Conquistas' }),
    )
    expect(openAchievements).toHaveBeenCalledTimes(1)

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ferreiro Evolua seus equipamentos.',
      }),
    )
    expect(screen.getByRole('dialog', { name: 'Ferreiro' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Mercado Compre e venda itens com outros aventureiros.',
      }),
    )
    await screen.findByRole('heading', { name: 'Mercado' })
    expect(router.state.location.pathname).toBe('/game/city/market')

    await router.navigate('/game/city')
    await screen.findByRole('heading', { name: 'Vila de Oakhaven' })
    fireEvent.click(screen.getByRole('link', { name: 'Voltar aos arredores' }))
    await screen.findByRole('heading', { name: 'Entrada da cidade' })
    expect(router.state.location.pathname).toBe('/game/entrance')
  })
})
