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
import { GamePlayerContext } from '../game-player'
import type { MarketListing } from './market-api'
import { MyStoreScreen } from './my-store-screen'

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

const playerWithItems: Character = {
  id: 'char-1',
  name: 'Gaelian',
  modelId: 'male-01',
  level: 6,
  experience: 18,
  experienceForNextLevel: 120,
  gold: 300,
  currentHp: 120,
  maxHp: 120,
  strength: 18,
  defense: 14,
  speed: 15,
  baseAttributes: { strength: 18, defense: 14, speed: 15 },
  inventory: [
    {
      id: 'inv-wood',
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
    {
      id: 'inv-chest',
      itemId: 'item_chest_common',
      name: 'Baú Comum',
      description: 'Contém um item aleatório.',
      image: 'interface/chest',
      type: 'consumable',
      stackable: true,
      quantity: 1,
      equippedSlot: null,
      opensChest: true,
      projectedAttributes: null,
    },
    {
      id: 'inv-xp',
      itemId: 'cons_experience',
      name: 'Experiência',
      description: 'Concede 1 XP.',
      image: 'materials/star',
      type: 'consumable',
      stackable: true,
      quantity: 5,
      equippedSlot: null,
      experiencePerUnit: 1,
      maxUsefulQuantity: 5,
      projectedAttributes: null,
    },
  ],
  equipment: { weapon: null, armor: null },
  inventoryCapacity: 10,
  achievementsRevision: 0,
  inventoryRevision: 1,
}

const activeListing: MarketListing = {
  id: 'listing-1',
  category: 'material',
  unitPrice: 5,
  quantity: 10,
  isOwnListing: true,
  createdAt: '2027-01-01T10:00:00.000Z',
  item: {
    id: 'listing-1',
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
}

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

function renderStore(player = playerWithItems) {
  const applyCharacter = vi.fn()
  const router = createMemoryRouter(
    [
      {
        path: '/game/city/market/store',
        element: (
          <GamePlayerContext.Provider value={{ player, applyCharacter }}>
            <MyStoreScreen />
          </GamePlayerContext.Provider>
        ),
      },
      { path: '/game/city/market', element: <h1>Mercado</h1> },
    ],
    { initialEntries: ['/game/city/market/store'] },
  )
  return {
    ...render(<RouterProvider router={router} />),
    router,
    applyCharacter,
  }
}

describe('MyStoreScreen', () => {
  it('opens on Disponíveis, hides chests and experience stars, validates zero price, and lists an item', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ listings: [], maxListings: 5 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          character: { ...playerWithItems, inventoryRevision: 2 },
          listing: activeListing,
        }),
      })
    vi.stubGlobal('fetch', fetchMock)

    const { applyCharacter } = renderStore()

    expect(
      screen.getByRole('tab', { name: 'Disponíveis', selected: true }),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: /Graveto/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Baú Comum/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Experiência/ })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Graveto/ }))
    const dialog = screen.getByRole('dialog', { name: 'Graveto' })
    const priceInput = within(dialog).getByRole<HTMLInputElement>('textbox', {
      name: 'Preço em ouro',
    })
    expect(priceInput.value).toBe('0')

    // Zero price triggers validation toast
    fireEvent.click(within(dialog).getByRole('button', { name: 'Vender' }))
    expect(toast.error).toHaveBeenCalledWith(
      'Informe um valor maior ou igual a 1 para colocar à venda.',
      expect.any(Object),
    )

    fireEvent.change(priceInput, { target: { value: '5' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Vender' }))

    const confirm = screen.getByRole('dialog', { name: 'Colocar à venda?' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Vender' }))

    await waitFor(() => expect(applyCharacter).toHaveBeenCalledTimes(1))
    expect(toast.success).toHaveBeenCalledWith(
      'Item colocado à venda.',
      expect.any(Object),
    )
  })

  it('lists active items in Gerenciar and removes a listing after confirmation', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ listings: [activeListing], maxListings: 5 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          character: { ...playerWithItems, inventoryRevision: 2 },
        }),
      })
    vi.stubGlobal('fetch', fetchMock)

    const { applyCharacter } = renderStore()

    const manageTab = screen.getByRole('tab', { name: 'Gerenciar' })
    fireEvent.mouseDown(manageTab, { button: 0, ctrlKey: false })
    fireEvent.click(manageTab)
    expect(await screen.findByText('Toque para gerenciar 1/5')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Graveto x10/ }))

    const dialog = screen.getByRole('dialog', { name: 'Graveto' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remover' }))

    const confirm = screen.getByRole('dialog', { name: 'Remover da venda?' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Remover' }))

    await waitFor(() => expect(applyCharacter).toHaveBeenCalledTimes(1))
    expect(
      await screen.findByText('Você não possui itens à venda.'),
    ).toBeTruthy()
  })
})
