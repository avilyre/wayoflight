import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Character } from '@/shared/lib/character'
import { GameFeedbackProvider } from '../feedback/game-feedback'
import type { CraftCatalog } from './crafting-api'
import { CraftingSheet } from './crafting-sheet'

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
  gold: 100,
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

const sampleCatalog: CraftCatalog = {
  characterId: 'char-1',
  revision: 2,
  recipes: [
    {
      id: 'recipe-sword',
      category: 'equipment',
      item: {
        id: 'recipe-sword',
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
      requirements: [
        {
          itemId: 'mat_wood',
          name: 'Graveto',
          image: 'materials/wood_sticky',
          quantity: 2,
          available: 4,
        },
      ],
      minQuantity: 1,
      maxQuantity: 1,
      maxByIngredients: 2,
    },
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
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('CraftingSheet', () => {
  it('loads recipes, switches categories, opens detail, and retries after load failure', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: { code: 'CRF-05' } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => sampleCatalog,
      })
    vi.stubGlobal('fetch', fetchMock)

    const onClose = vi.fn()
    render(
      <GameFeedbackProvider>
        <CraftingSheet
          game={{ player: basePlayer, applyCharacter: vi.fn() }}
          onClose={onClose}
        />
      </GameFeedbackProvider>,
    )

    expect(
      await screen.findByText('Não foi possível carregar as receitas.'),
    ).toBeTruthy()
    expect(toast.error).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ description: 'CRF-05' }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByText('Toque para construir')).toBeTruthy()
    expect(screen.getByText('Espada Simples')).toBeTruthy()

    const materialsTab = screen.getByRole('tab', { name: 'Materiais' })
    fireEvent.mouseDown(materialsTab, { button: 0, ctrlKey: false })
    fireEvent.click(materialsTab)
    expect(
      await screen.findByText('Nenhuma receita disponível nesta categoria.'),
    ).toBeTruthy()

    const equipmentTab = screen.getByRole('tab', { name: 'Equipamentos' })
    fireEvent.mouseDown(equipmentTab, { button: 0, ctrlKey: false })
    fireEvent.click(equipmentTab)

    fireEvent.click(
      await screen.findByRole('button', { name: /Espada Simples/ }),
    )
    const detail = screen.getByRole('dialog', { name: 'Espada Simples' })
    expect(
      within(detail).getByRole('button', { name: 'Construir' }),
    ).toBeTruthy()

    fireEvent.click(within(detail).getByRole('button', { name: 'Voltar' }))
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Espada Simples' }),
      ).toBeNull(),
    )
  })
})
