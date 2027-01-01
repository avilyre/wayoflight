import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Character } from '@/shared/lib/character'
import { GamePlayerContext } from '../game-player'
import type { CraftCatalog, CraftRecipe } from './crafting-api'
import { MarketScreen } from './market-screen'

vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}))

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

function makeRecipe(
  id: string,
  category: CraftRecipe['category'],
  name: string,
  description: string,
  image: string,
  overrides?: Partial<CraftRecipe>,
): CraftRecipe {
  const baseItem = {
    id,
    name,
    description,
    image,
    quantity: 1,
    equippedSlot: null,
    projectedAttributes: null,
  }
  const item: CraftRecipe['item'] =
    category === 'equipment'
      ? { ...baseItem, type: 'weapon', stackable: false, modifiers: {} }
      : category === 'consumable'
        ? { ...baseItem, type: 'consumable', stackable: true, healing: 30 }
        : { ...baseItem, type: 'material', stackable: true }
  return {
    id,
    category,
    item,
    requirements: [
      {
        itemId: 'mat_wood',
        name: 'Graveto',
        image: 'materials/wood_sticky',
        quantity: 2,
        available: 2,
      },
    ],
    minQuantity: 1,
    maxQuantity: 1,
    maxByIngredients: 1,
    ...overrides,
  }
}

const catalogFixture: CraftCatalog = {
  characterId: player.id,
  revision: player.inventoryRevision,
  recipes: [
    makeRecipe(
      'craft_simple_sword',
      'equipment',
      'Espada Simples',
      'Uma lâmina modesta, comum entre aventureiros iniciantes.',
      'equipments/adventure_sword',
    ),
    makeRecipe(
      'craft_reinforced_sword',
      'equipment',
      'Espada Reforçada',
      'Uma lâmina robusta com empunhadura reforçada para combates mais intensos.',
      'equipments/adventure_sword',
    ),
    makeRecipe(
      'craft_iron_sword',
      'equipment',
      'Espada de Ferro',
      'Uma espada forjada em ferro maciço, equilibrada e confiável em batalha.',
      'equipments/long_sword',
    ),
    makeRecipe(
      'craft_simple_armor',
      'equipment',
      'Armadura Simples',
      'Uma armadura leve de couro, própria para longas jornadas.',
      'equipments/leather_armor',
      { maxQuantity: 0, maxByIngredients: 0, minQuantity: null },
    ),
    makeRecipe(
      'craft_fiber',
      'material',
      'Fibra',
      'Fibras vegetais preparadas para produção artesanal.',
      'materials/plant-fiber',
    ),
    makeRecipe(
      'craft_cloth',
      'material',
      'Tecido',
      'Tecido produzido a partir de fibras vegetais.',
      'materials/cloth',
    ),
    makeRecipe(
      'craft_health_potion',
      'consumable',
      'Poção P',
      'Um elixir rubro que recupera 30 HP.',
      'materials/health_potion',
    ),
  ],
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
  vi.unstubAllGlobals()
})

function renderMarket({
  applyCharacter = vi.fn(),
  reconcile,
}: {
  applyCharacter?: (character: Character) => void
  reconcile?: (code: string) => Promise<Character | undefined>
} = {}) {
  const router = createMemoryRouter(
    [
      {
        path: '/game/city/market',
        element: (
          <GamePlayerContext.Provider
            value={{
              player,
              applyCharacter,
              reconcile,
            }}
          >
            <MarketScreen />
          </GamePlayerContext.Provider>
        ),
      },
      { path: '/game/city', element: <h1>Vila de Oakhaven</h1> },
    ],
    { initialEntries: ['/game/city/market'] },
  )
  return { router, ...render(<RouterProvider router={router} />) }
}

describe('MarketScreen', () => {
  it('shows loading dots, renders all recipes per category tab, and navigates back', async () => {
    let resolveFetch!: (value: Response) => void
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve
          }),
      ),
    )

    const { container, router } = renderMarket()

    expect(await screen.findByRole('heading', { name: 'Mercado' })).toBeTruthy()
    expect(
      container.querySelector('img[src="/assets/city/market_stall.webp"]'),
    ).toBeTruthy()
    expect(
      screen.getByRole('status', { name: 'Carregando receitas' }),
    ).toBeTruthy()

    resolveFetch(
      new Response(JSON.stringify(catalogFixture), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )

    expect(await screen.findByText('Toque para construir')).toBeTruthy()
    const equipmentList = screen.getByRole('list')
    expect(within(equipmentList).getAllByRole('listitem')).toHaveLength(4)
    expect(within(equipmentList).getByText('Espada Simples')).toBeTruthy()
    expect(
      within(equipmentList).getByText(
        'Uma lâmina modesta, comum entre aventureiros iniciantes.',
      ),
    ).toBeTruthy()
    expect(within(equipmentList).getByText('Armadura Simples')).toBeTruthy()

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Materiais' }), {
      button: 0,
      ctrlKey: false,
    })
    const materialsList = screen.getByRole('list')
    expect(within(materialsList).getAllByRole('listitem')).toHaveLength(2)
    expect(within(materialsList).getByText('Fibra')).toBeTruthy()
    expect(within(materialsList).getByText('Tecido')).toBeTruthy()

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Consumíveis' }), {
      button: 0,
      ctrlKey: false,
    })
    const consumablesList = screen.getByRole('list')
    expect(within(consumablesList).getAllByRole('listitem')).toHaveLength(1)
    expect(within(consumablesList).getByText('Poção P')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    await screen.findByRole('heading', { name: 'Vila de Oakhaven' })
    expect(router.state.location.pathname).toBe('/game/city')
  })

  it('opens CraftItemDetail directly from the list and recovers from catalog load errors', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'CRF-05' } }), {
          status: 500,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(catalogFixture), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    renderMarket()

    expect(
      await screen.findByText('Não foi possível carregar as receitas.'),
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    await waitFor(() =>
      expect(screen.getByText('Toque para construir')).toBeTruthy(),
    )

    fireEvent.click(
      within(screen.getByRole('list')).getByRole('button', {
        name: /Espada Simples/,
      }),
    )

    const detail = screen.getByRole('dialog', { name: 'Espada Simples' })
    expect(
      within(detail).getByRole('button', { name: 'Construir' }),
    ).toBeTruthy()
    fireEvent.click(within(detail).getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByRole('dialog', { name: 'Espada Simples' })).toBeNull()
  })

  it('keeps CraftItemDetail dismissible and exposes reload after a failed craft', async () => {
    const reconcile = vi.fn().mockResolvedValue(undefined)
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify(catalogFixture), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'INV-03' } }), {
          status: 409,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(catalogFixture), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
    vi.stubGlobal('fetch', fetchMock)

    renderMarket({ reconcile })

    expect(await screen.findByText('Toque para construir')).toBeTruthy()

    fireEvent.click(
      within(screen.getByRole('list')).getByRole('button', {
        name: /Espada Simples/,
      }),
    )
    const detail = screen.getByRole('dialog', { name: 'Espada Simples' })
    fireEvent.click(within(detail).getByRole('button', { name: 'Construir' }))

    await waitFor(() => expect(reconcile).toHaveBeenCalledWith('INV-03'))
    expect(screen.getByRole('dialog', { name: 'Espada Simples' })).toBeTruthy()

    fireEvent.click(within(detail).getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByRole('dialog', { name: 'Espada Simples' })).toBeNull()
    expect(
      screen.getByText('Não foi possível carregar as receitas.'),
    ).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Toque para construir')).toBeTruthy()
  })

  it('shows empty state when a category has no recipes and retries failed scene image', async () => {
    const emptyCatalog: CraftCatalog = {
      characterId: player.id,
      revision: player.inventoryRevision,
      recipes: [],
    }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(emptyCatalog), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    )

    const { container } = renderMarket()

    expect(
      await screen.findByText('Nenhuma receita disponível nesta categoria.'),
    ).toBeTruthy()

    const sceneImage = container.querySelector(
      'img[src="/assets/city/market_stall.webp"]',
    )!
    fireEvent.error(sceneImage)
    const retryButton = screen.getByRole('button', {
      name: 'Recarregar cenário',
    })
    expect(retryButton).toBeTruthy()

    fireEvent.click(retryButton)
    expect(
      screen.queryByRole('button', { name: 'Recarregar cenário' }),
    ).toBeNull()
  })
})
