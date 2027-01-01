import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Character } from '@/shared/lib/character'
import { GameFeedbackProvider } from '../feedback/game-feedback'
import { GamePlayerContext } from '../game-player'
import type { MarketListing } from './market-api'
import { MarketScreen } from './market-screen'

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const basePlayer: Character = {
  id: 'char-1',
  name: 'Gaelian',
  modelId: 'male-01',
  level: 6,
  experience: 18,
  experienceForNextLevel: 120,
  gold: 2_500,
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
  inventoryRevision: 2,
}

const sampleListings: MarketListing[] = [
  {
    id: 'listing-sword',
    category: 'equipment',
    unitPrice: 1_500,
    quantity: 1,
    isOwnListing: false,
    createdAt: '2027-01-01T10:00:00.000Z',
    item: {
      id: 'listing-sword',
      itemId: 'weapon_simple_sword',
      name: 'Espada Simples',
      description: 'Uma lâmina modesta.',
      image: 'equipments/adventure_sword',
      type: 'weapon',
      stackable: false,
      quantity: 1,
      equippedSlot: null,
      modifiers: { strength: 3 },
      projectedAttributes: { strength: 21, defense: 14, speed: 15 },
    },
  },
  {
    id: 'listing-own-wood',
    category: 'material',
    unitPrice: 5,
    quantity: 10,
    isOwnListing: true,
    createdAt: '2027-01-01T09:00:00.000Z',
    item: {
      id: 'listing-own-wood',
      itemId: 'mat_wood',
      name: 'Graveto',
      description: 'Galho seco.',
      image: 'materials/wood_sticky',
      type: 'material',
      stackable: true,
      quantity: 10,
      equippedSlot: null,
      projectedAttributes: null,
    },
  },
]

beforeEach(() => {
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
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

function renderMarket(player = basePlayer) {
  const applyCharacter = vi.fn()
  const router = createMemoryRouter(
    [
      {
        path: '/game/city/market',
        element: (
          <GameFeedbackProvider>
            <GamePlayerContext.Provider value={{ player, applyCharacter }}>
              <MarketScreen />
            </GamePlayerContext.Provider>
          </GameFeedbackProvider>
        ),
      },
      { path: '/game/city/market/store', element: <h1>Meu Comércio</h1> },
      { path: '/game/city', element: <h1>Cidade</h1> },
    ],
    { initialEntries: ['/game/city/market'] },
  )
  return {
    ...render(<RouterProvider router={router} />),
    router,
    applyCharacter,
  }
}

describe('MarketScreen', () => {
  it('renders player listings with compact gold prices, disables own listing buy controls, and navigates to My Store', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ listings: sampleListings }),
      }),
    )

    const { router } = renderMarket()

    expect(await screen.findByText('Toque para comprar')).toBeTruthy()
    expect(screen.getByText('Espada Simples')).toBeTruthy()
    expect(screen.getByText('1,5k')).toBeTruthy()

    // Switch to Materiais and inspect own listing
    const materialsTab = screen.getByRole('tab', { name: 'Materiais' })
    fireEvent.mouseDown(materialsTab, { button: 0, ctrlKey: false })
    fireEvent.click(materialsTab)
    const woodButton = await screen.findByRole('button', {
      name: /Graveto x10/,
    })
    fireEvent.click(woodButton)

    const dialog = screen.getByRole('dialog', { name: 'Graveto' })
    expect(
      within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Comprar' })
        .disabled,
    ).toBe(true)
    expect(within(dialog).getByRole<HTMLInputElement>('slider').disabled).toBe(
      true,
    )

    fireEvent.click(within(dialog).getByRole('button', { name: 'Voltar' }))

    fireEvent.click(screen.getByRole('button', { name: 'Meu Comércio' }))
    await screen.findByRole('heading', { name: 'Meu Comércio' })
    expect(router.state.location.pathname).toBe('/game/city/market/store')
  })

  it('shows MKT-08 toast when buyer lacks gold and completes purchase with confirmation and acquired overlay', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ listings: sampleListings }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          character: { ...basePlayer, gold: 1_000, inventoryRevision: 3 },
          acquired: {
            itemId: 'weapon_simple_sword',
            name: 'Espada Simples',
            image: 'equipments/adventure_sword',
            quantity: 1,
            stackable: false,
          },
          listing: null,
        }),
      })
    vi.stubGlobal('fetch', fetchMock)

    // First test insufficient gold toast
    renderMarket({ ...basePlayer, gold: 100 })
    fireEvent.click(
      await screen.findByRole('button', { name: /Espada Simples/ }),
    )
    const poorDialog = screen.getByRole('dialog', { name: 'Espada Simples' })
    fireEvent.click(within(poorDialog).getByRole('button', { name: 'Comprar' }))
    expect(toast.error).toHaveBeenCalledWith(
      'Ouro insuficiente para esta compra.',
      expect.objectContaining({ description: 'MKT-08' }),
    )
    cleanup()

    // Now test full purchase with enough gold
    fetchMock.mockReset()
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ listings: sampleListings }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          character: { ...basePlayer, gold: 1_000, inventoryRevision: 3 },
          acquired: {
            itemId: 'weapon_simple_sword',
            name: 'Espada Simples',
            image: 'equipments/adventure_sword',
            quantity: 1,
            stackable: false,
          },
          listing: null,
        }),
      })

    const { applyCharacter } = renderMarket(basePlayer)
    fireEvent.click(
      await screen.findByRole('button', { name: /Espada Simples/ }),
    )
    const dialog = screen.getByRole('dialog', { name: 'Espada Simples' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Comprar' }))

    const confirm = screen.getByRole('dialog', { name: 'Comprar item?' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Comprar' }))

    await waitFor(() => expect(applyCharacter).toHaveBeenCalledTimes(1))
    expect(
      await screen.findByRole('dialog', { name: 'Item obtido' }),
    ).toBeTruthy()
  })
})
