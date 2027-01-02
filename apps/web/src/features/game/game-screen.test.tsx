import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Character } from '@/shared/lib/character'
import { GameScreen } from './game-screen'
import { healthIndicator } from './resource-bar'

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

const player = {
  id: 'player',
  baseAttributes: { strength: 21, defense: 17, speed: 19 },
  equipment: { weapon: null, armor: null },
  inventoryCapacity: 10,
  inventoryRevision: 0,
  achievementsRevision: 1,
  name: 'Fenwin',
  modelId: 'male-01',
  level: 3,
  currentHp: 25,
  maxHp: 100,
  gold: 104,
  experience: 32,
  experienceForNextLevel: 60,
  strength: 21,
  defense: 17,
  speed: 19,
  inventory: [] as const,
}

it.each([
  [100, 100, 100, 'success'],
  [75, 100, 75, 'success'],
  [51, 100, 51, 'success'],
  [50, 100, 50, 'warning'],
  [26, 100, 26, 'warning'],
  [25, 100, 25, 'danger'],
  [1, 100, 1, 'danger'],
  [0, 100, 0, 'danger'],
  [150, 100, 100, 'success'],
  [-10, 100, 0, 'danger'],
  [0, 0, 0, 'danger'],
  [NaN, 100, 0, 'danger'],
])(
  'maps %s HP of %s to the visual range and token',
  (hp, max, percent, token) => {
    expect(healthIndicator(hp, max)).toEqual({
      percent,
      color: `var(--${token})`,
    })
  },
)

it('renders official status and opens the inventory with focus restoration', () => {
  render(
    <GameScreen
      player={player}
      mutateInventory={vi.fn()}
      recoverInventory={vi.fn()}
      onMenu={vi.fn()}
      onCombatExit={() => {}}
      onSessionExpired={() => {}}
      onLogout={vi.fn()}
      logoutBusy={false}
    />,
  )
  const navbar = screen.getByRole('banner')
  expect(navbar.textContent).toContain('25/100')
  expect(within(navbar).getByText('Ouro 104')).toBeTruthy()
  expect(
    within(navbar)
      .getByRole('progressbar', { name: 'Vida' })
      .getAttribute('aria-valuenow'),
  ).toBe('25')
  expect(
    within(navbar).getByRole('progressbar', { name: 'Experiência' })
      .textContent,
  ).toBe('32/60')
  const trigger = within(navbar).getByRole('button', { name: 'Inventário' })
  trigger.focus()
  fireEvent.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Inventário' })
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  const inventoryXp = within(dialog).getByRole('progressbar', {
    name: 'Experiência',
  })
  expect(inventoryXp.getAttribute('aria-valuetext')).toBe('32 de 60')
  expect(inventoryXp.textContent).toBe('32/60')
  const inventoryHealth = within(dialog).getByRole('progressbar', {
    name: 'Vida',
  })
  expect(inventoryHealth.getAttribute('aria-valuenow')).toBe('25')
  expect(inventoryHealth.textContent).toBe('25/100')
  expect(within(dialog).queryByText(/^(Vida|XP|Ouro|Nível)$/)).toBeNull()
  const level = within(dialog).getByText('Nv. 3')
  const gold = within(dialog).getByTitle('Ouro 104')
  expect(level.parentElement).toBe(gold.parentElement?.parentElement)
  expect(within(gold).getByText('Ouro 104')).toBeTruthy()
  expect(within(gold).getByText('104')).toBeTruthy()
  expect(within(dialog).queryByText('Inventário vazio')).toBeNull()
  expect(within(dialog).getByText('0 itens')).toBeTruthy()
  const equipment = within(dialog).getByRole('list', { name: 'Equipamentos' })
  const items = within(dialog).getByRole('list', { name: 'Itens' })
  expect(within(equipment).getAllByRole('listitem')).toHaveLength(5)
  expect(
    within(equipment).getAllByText(/equipamento \d bloqueado/),
  ).toHaveLength(3)
  expect(within(equipment).getByText('Arma, espaço vazio')).toBeTruthy()
  expect(within(equipment).getByText('Armadura, espaço vazio')).toBeTruthy()
  expect(within(equipment).queryByText(/Ferramenta/)).toBeNull()
  expect(within(items).getAllByRole('listitem')).toHaveLength(10)
  const skills = within(dialog).getByRole('button', { name: 'Habilidades' })
  expect(skills.getAttribute('aria-expanded')).toBe('true')
  expect(within(dialog).queryByRole('button', { name: 'Maestrias' })).toBeNull()
  const attributes = within(dialog).getByRole('button', { name: 'Atributos' })
  const achievements = within(dialog).getByRole('button', {
    name: 'Conquistas',
  })
  const slots = { name: /Espaço [1-3]: equipar conquista/ }
  expect(attributes.getAttribute('aria-expanded')).toBe('false')
  expect(achievements.getAttribute('aria-expanded')).toBe('false')
  expect(within(dialog).queryAllByRole('button', slots)).toHaveLength(0)
  fireEvent.click(achievements)
  expect(attributes.getAttribute('aria-expanded')).toBe('false')
  expect(achievements.getAttribute('aria-expanded')).toBe('true')
  expect(within(dialog).getAllByRole('button', slots)).toHaveLength(3)
  fireEvent.click(attributes)
  expect(attributes.getAttribute('aria-expanded')).toBe('true')
  expect(within(dialog).getAllByRole('button', slots)).toHaveLength(3)
  fireEvent.click(achievements)
  expect(within(dialog).queryAllByRole('button', slots)).toHaveLength(0)
  const back = within(dialog).getByRole('button', { name: 'Voltar' })
  expect(document.activeElement).toBe(back)
  expect(back.querySelector('svg')).toBeTruthy()
  expect(back.querySelector('img')).toBeNull()
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(trigger)
})

it('exposes both settings actions and blocks dismissal during logout', () => {
  const onMenu = vi.fn()
  const onLogout = vi.fn()
  const view = (logoutBusy: boolean) => (
    <GameScreen
      player={player}
      mutateInventory={vi.fn()}
      recoverInventory={vi.fn()}
      onMenu={onMenu}
      onCombatExit={() => {}}
      onSessionExpired={() => {}}
      onLogout={onLogout}
      logoutBusy={logoutBusy}
      logoutError={
        logoutBusy
          ? undefined
          : { message: 'Não foi possível sair.', code: 'AUTH-07' }
      }
    />
  )
  const { rerender } = render(view(false))
  fireEvent.click(screen.getByRole('button', { name: 'Configurações' }))
  const dialog = screen.getByRole('dialog', { name: 'Configurações' })
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Trocar personagem' }),
  )
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sair da conta' }))
  expect(onMenu).toHaveBeenCalledOnce()
  expect(onLogout).toHaveBeenCalledOnce()
  expect(within(dialog).getByRole('alert').textContent).toContain('AUTH-07')
  const back = within(dialog).getByRole<HTMLButtonElement>('button', {
    name: 'Voltar',
  })
  expect(back.querySelector('svg')).toBeTruthy()
  rerender(view(true))
  expect(back.disabled).toBe(true)
  fireEvent(dialog, new Event('cancel', { cancelable: true }))
  fireEvent.pointerDown(dialog)
  fireEvent.click(dialog)
  expect(dialog).toBe(screen.getByRole('dialog', { name: 'Configurações' }))
  expect(
    within(dialog).getByRole<HTMLButtonElement>('button', { name: 'Saindo' })
      .disabled,
  ).toBe(true)
  rerender(view(false))
  fireEvent.pointerDown(dialog)
  fireEvent.click(dialog)
  expect(screen.queryByRole('dialog')).toBeNull()
})

it.each<[string, Character['equipment']['weapon'], string]>([
  ['unarmed', null, '/assets/characters/male-01/body.webp'],
  [
    'a sword',
    {
      id: 'sword-1',
      name: 'Espada Simples',
      description: 'Uma lâmina modesta.',
      image: 'equipments/adventure_sword',
      type: 'weapon',
      stackable: false,
      modifiers: { strength: 3 },
      masteryFamily: 'sword',
      quantity: 1,
      equippedSlot: 'weapon',
      projectedAttributes: null,
    },
    '/assets/characters/male-01/body-sword.webp',
  ],
  [
    'a bow',
    {
      id: 'bow-1',
      name: 'Arco Simples',
      description: 'Um arco leve e simples.',
      image: 'equipments/adventure_bow',
      type: 'weapon',
      stackable: false,
      modifiers: { strength: 2, speed: 3 },
      masteryFamily: 'bow',
      quantity: 1,
      equippedSlot: 'weapon',
      projectedAttributes: null,
    },
    '/assets/characters/male-01/body-bow.webp',
  ],
  [
    'an axe without mastery family',
    {
      id: 'axe-1',
      name: 'Machado de Ferro',
      description: 'Um machado pesado.',
      image: 'equipments/steel_axe',
      type: 'weapon',
      stackable: false,
      modifiers: { strength: 10, speed: -4 },
      quantity: 1,
      equippedSlot: 'weapon',
      projectedAttributes: null,
    },
    '/assets/characters/male-01/body.webp',
  ],
])(
  'renders the expected inventory full-body artwork when equipped with %s',
  (_, weapon, expectedSrc) => {
    render(
      <GameScreen
        player={{ ...player, equipment: { weapon, armor: null } }}
        mutateInventory={vi.fn()}
        recoverInventory={vi.fn()}
        onMenu={vi.fn()}
        onCombatExit={() => {}}
        onSessionExpired={() => {}}
        onLogout={vi.fn()}
        logoutBusy={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Inventário' }))
    const dialog = screen.getByRole('dialog', { name: 'Inventário' })
    const artwork = within(dialog).getByRole('img', {
      name: 'Personagem Fenwin de corpo inteiro',
    })
    expect(artwork.getAttribute('src')).toBe(expectedSrc)
  },
)
