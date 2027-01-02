import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Character } from '@/shared/lib/character'
import { GameFeedbackProvider } from '../feedback/game-feedback'
import { MailSheet } from './mail-sheet'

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

const expiresAt = new Date(Date.now() + 29 * 24 * 60 * 60 * 1000).toISOString()

const announcementMail = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Comunicado da Vila',
  paragraphs: ['Primeiro parágrafo.', 'Segundo parágrafo importante.'],
  gold: 0,
  rewards: [],
  hasRewards: false,
  read: false,
  claimed: false,
  createdAt: new Date().toISOString(),
  expiresAt,
}

const rewardMail = {
  id: '22222222-2222-4222-8222-222222222222',
  title: 'Recompensa de Evento',
  paragraphs: ['Obrigado por participar!'],
  gold: 1500,
  rewards: [
    {
      itemId: 'mat_wood',
      name: 'Madeira',
      image: 'materials/wood_trunk',
      stackable: true,
      quantity: 5,
    },
    {
      itemId: 'weapon_simple_sword',
      name: 'Espada Simples',
      image: 'equipments/adventure_sword',
      stackable: false,
      quantity: 1,
    },
  ],
  hasRewards: true,
  read: false,
  claimed: false,
  createdAt: new Date().toISOString(),
  expiresAt,
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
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

describe('MailSheet', () => {
  it('shows loading dots, renders unread/read tabs, marks announcements read, and claims rewards with overlay', async () => {
    const applyCharacter = vi.fn()
    const onStatusChange = vi.fn()
    const fetchMock = vi.fn((url: string) => {
      if (url === '/api/characters/me/mail') {
        return Promise.resolve(
          jsonResponse({
            characterId: basePlayer.id,
            mails: [rewardMail, announcementMail],
            cityStatus: { mail: { hasUnread: true } },
          }),
        )
      }
      if (url.endsWith(`/${announcementMail.id}/read`)) {
        return Promise.resolve(
          jsonResponse({
            mail: { ...announcementMail, read: true },
            cityStatus: { mail: { hasUnread: true } },
          }),
        )
      }
      if (url.endsWith(`/${rewardMail.id}/claim`)) {
        return Promise.resolve(
          jsonResponse({
            character: {
              ...basePlayer,
              gold: basePlayer.gold + rewardMail.gold,
              inventoryRevision: basePlayer.inventoryRevision + 1,
            },
            mail: { ...rewardMail, read: true, claimed: true },
            acquiredItems: rewardMail.rewards,
            acquiredGold: rewardMail.gold,
            cityStatus: { mail: { hasUnread: false } },
          }),
        )
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`))
    })
    vi.stubGlobal('fetch', fetchMock)

    render(
      <GameFeedbackProvider>
        <MailSheet
          game={{ player: basePlayer, applyCharacter }}
          onStatusChange={onStatusChange}
          onClose={vi.fn()}
        />
      </GameFeedbackProvider>,
    )

    expect(
      screen.getByRole('status', { name: 'Carregando correio' }),
    ).toBeTruthy()

    const mailDialog = screen.getByRole('dialog', { name: 'Correio' })
    expect(
      mailDialog.querySelector('header img[src="/assets/interface/mail.webp"]'),
    ).toBeTruthy()

    await screen.findByText('Comunicado da Vila')
    expect(screen.getByRole('tab', { name: 'Não lidos (2)' })).toBeTruthy()
    expect(
      screen.getByText(/Expira em \d+ dias • Contém recompensas/),
    ).toBeTruthy()
    expect(
      mailDialog.querySelectorAll('img[src="/assets/materials/scroll.webp"]'),
    ).toHaveLength(2)

    // Open announcement mail: no Recompensas section, primary action is "Marcar como lido".
    fireEvent.click(screen.getByRole('button', { name: /Comunicado da Vila/ }))
    const announcementDialog = screen.getByRole('dialog', {
      name: 'Comunicado da Vila',
    })
    expect(
      within(announcementDialog).getByText('Primeiro parágrafo.'),
    ).toBeTruthy()
    expect(
      within(announcementDialog).getByText('Segundo parágrafo importante.'),
    ).toBeTruthy()
    expect(within(announcementDialog).queryByText('Recompensas')).toBeNull()
    expect(within(announcementDialog).getByText(/Expira em/)).toBeTruthy()

    fireEvent.click(
      within(announcementDialog).getByRole('button', {
        name: 'Marcar como lido',
      }),
    )
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Comunicado da Vila' }),
      ).toBeNull(),
    )
    expect(screen.getByRole('tab', { name: 'Não lidos (1)' })).toBeTruthy()

    // Open reward mail: shows Recompensas grid with no empty slots (gold + 2 items = 3 slots).
    fireEvent.click(
      screen.getByRole('button', { name: /Recompensa de Evento/ }),
    )
    const rewardDialog = screen.getByRole('dialog', {
      name: 'Recompensa de Evento',
    })
    expect(within(rewardDialog).getByText('Recompensas')).toBeTruthy()
    expect(within(rewardDialog).getByText('1,5k')).toBeTruthy()
    const rewardSlots = within(rewardDialog)
      .getByRole('list', { name: 'Recompensas' })
      .querySelectorAll('li')
    expect(rewardSlots).toHaveLength(3)

    fireEvent.click(
      within(rewardDialog).getByRole('button', { name: 'Resgatar' }),
    )

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Recompensa de Evento' }),
      ).toBeNull(),
    )
    expect(applyCharacter).toHaveBeenCalledTimes(1)
    expect(onStatusChange).toHaveBeenLastCalledWith({
      mail: { hasUnread: false },
    })

    // Acquired items overlay shows both gold (without ×) and items.
    const acquiredDialog = await screen.findByRole('dialog', {
      name: 'Itens obtidos',
    })
    expect(within(acquiredDialog).getByText('Ouro 1,5k')).toBeTruthy()
    expect(within(acquiredDialog).getByText('Madeira ×5')).toBeTruthy()
    expect(within(acquiredDialog).getByText('Espada Simples')).toBeTruthy()
    fireEvent.click(
      within(acquiredDialog).getByRole('button', {
        name: 'Toque para continuar',
      }),
    )

    // Unread tab is now empty and counter disappears.
    expect(screen.getByRole('tab', { name: 'Não lidos' })).toBeTruthy()
    expect(screen.getByText('Nenhuma mensagem não lida.')).toBeTruthy()

    // Switch to Lidos tab and verify read messages use Check icon instead of scroll and disabled "Resgatado" / "Lido" buttons.
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Lidos' }), {
      button: 0,
      ctrlKey: false,
    })
    const readRewardButton = await screen.findByRole('button', {
      name: /Recompensa de Evento/,
    })
    expect(
      mailDialog.querySelectorAll('img[src="/assets/materials/scroll.webp"]'),
    ).toHaveLength(0)
    expect(readRewardButton.querySelector('svg')).toBeTruthy()

    fireEvent.click(readRewardButton)
    const readRewardDialog = screen.getByRole('dialog', {
      name: 'Recompensa de Evento',
    })
    expect(within(readRewardDialog).getByText('Recompensas')).toBeTruthy()
    const disabledClaim = within(readRewardDialog).getByRole('button', {
      name: 'Resgatado',
    }) as HTMLButtonElement
    expect(disabledClaim.disabled).toBe(true)
    fireEvent.click(
      within(readRewardDialog).getByRole('button', { name: 'Voltar' }),
    )

    // Verify read announcement mail keeps disabled "Lido" button.
    fireEvent.click(screen.getByRole('button', { name: /Comunicado da Vila/ }))
    const readAnnouncementDialog = screen.getByRole('dialog', {
      name: 'Comunicado da Vila',
    })
    const disabledRead = within(readAnnouncementDialog).getByRole('button', {
      name: 'Lido',
    }) as HTMLButtonElement
    expect(disabledRead.disabled).toBe(true)
  })
})
