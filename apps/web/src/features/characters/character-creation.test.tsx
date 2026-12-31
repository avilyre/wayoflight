import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as characterApi from './character-api'
import { CharacterCreation } from './character-creation'

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

beforeEach(() => {
  vi.restoreAllMocks()
  const prototype = HTMLDialogElement.prototype
  Object.defineProperty(prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true
    },
  })
  Object.defineProperty(prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false
    },
  })
})

afterEach(cleanup)

function renderCreation(currentCharacterId: string | null = null) {
  const loader = () => ({
    modelId: 'male-01',
    currentCharacterId,
  })
  const router = createMemoryRouter(
    [
      {
        path: '/character-creation',
        loader,
        element: <CharacterCreation />,
      },
      { path: '/character-selection', element: <div>Seleção</div> },
      { path: '/game/entrance', element: <div>Entrada</div> },
    ],
    { initialEntries: ['/character-creation'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

it('switches between base, sword, and bow previews alongside the name form', async () => {
  renderCreation()

  const baseButton = await screen.findByRole('button', { name: 'Padrão' })
  const swordButton = screen.getByRole('button', { name: 'Espada' })
  const bowButton = screen.getByRole('button', { name: 'Arco' })

  const activePill = () => document.querySelector('[data-preview-pill]')

  expect(baseButton.getAttribute('aria-pressed')).toBe('true')
  expect(baseButton.getAttribute('data-variant')).toBe('solid')
  expect(swordButton.getAttribute('aria-pressed')).toBe('false')
  expect(swordButton.getAttribute('data-variant')).toBe('outline')
  expect(bowButton.getAttribute('aria-pressed')).toBe('false')
  expect(activePill()?.textContent).toBe('Padrão')
  expect(activePill()?.className).toContain('character-pill-enter-initial')
  expect(screen.getByText('Visual padrão (sem arma)')).toBeTruthy()
  expect(
    screen
      .getByRole('img', { name: 'Personagem masculino' })
      .getAttribute('src'),
  ).toBe('/assets/characters/male-01/body.webp')
  expect(
    screen.getByRole('textbox', { name: 'Nome do personagem' }),
  ).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Criar personagem' })).toBeTruthy()

  fireEvent.click(swordButton)
  expect(swordButton.getAttribute('aria-pressed')).toBe('true')
  expect(swordButton.getAttribute('data-variant')).toBe('solid')
  expect(baseButton.getAttribute('aria-pressed')).toBe('false')
  expect(baseButton.getAttribute('data-variant')).toBe('outline')
  expect(activePill()?.textContent).toBe('Espada')
  expect(activePill()?.className).not.toContain('character-pill-enter-initial')
  expect(screen.getByText('Visual ao equipar: Espada')).toBeTruthy()
  expect(
    screen
      .getByRole('img', { name: 'Personagem masculino com espada' })
      .getAttribute('src'),
  ).toBe('/assets/characters/male-01/body-sword.webp')

  fireEvent.click(bowButton)
  expect(bowButton.getAttribute('aria-pressed')).toBe('true')
  expect(bowButton.getAttribute('data-variant')).toBe('solid')
  expect(swordButton.getAttribute('aria-pressed')).toBe('false')
  expect(activePill()?.textContent).toBe('Arco')
  expect(screen.getByText('Visual ao equipar: Arco')).toBeTruthy()
  expect(
    screen
      .getByRole('img', { name: 'Personagem masculino com arco' })
      .getAttribute('src'),
  ).toBe('/assets/characters/male-01/body-bow.webp')

  fireEvent.click(baseButton)
  expect(baseButton.getAttribute('aria-pressed')).toBe('true')
  expect(activePill()?.textContent).toBe('Padrão')
  expect(screen.getByText('Visual padrão (sem arma)')).toBeTruthy()
  expect(
    screen
      .getByRole('img', { name: 'Personagem masculino' })
      .getAttribute('src'),
  ).toBe('/assets/characters/male-01/body.webp')
})

it('validates the name inline, suggests a random name, and creates a new character', async () => {
  const suggestSpy = vi
    .spyOn(characterApi, 'suggestName')
    .mockResolvedValue({ name: 'Eldrin' })
  const saveSpy = vi
    .spyOn(characterApi, 'saveCharacter')
    .mockResolvedValue({ character: {} as characterApi.Character })

  const router = renderCreation()
  const input = await screen.findByRole('textbox', {
    name: 'Nome do personagem',
  })
  const submitButton = screen.getByRole('button', { name: 'Criar personagem' })

  fireEvent.click(submitButton)
  expect(screen.getByRole('alert').textContent).toBe(
    'O nome deve ter entre 3 e 20 letras.',
  )
  expect(saveSpy).not.toHaveBeenCalled()

  fireEvent.change(input, { target: { value: 'João' } })
  fireEvent.click(submitButton)
  expect(screen.getByRole('alert').textContent).toBe(
    'Use apenas letras sem acentos ou espaços.',
  )
  expect(saveSpy).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: 'Gerar nome aleatório' }))
  await waitFor(() => expect((input as HTMLInputElement).value).toBe('Eldrin'))
  expect(suggestSpy).toHaveBeenCalledWith('João')

  fireEvent.click(submitButton)
  await waitFor(() =>
    expect(saveSpy).toHaveBeenCalledWith('Eldrin', 'male-01', null),
  )
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/game/entrance'),
  )
})

it('confirms replacement when a character already exists', async () => {
  const saveSpy = vi
    .spyOn(characterApi, 'saveCharacter')
    .mockResolvedValue({ character: {} as characterApi.Character })

  const router = renderCreation('char-1')
  const input = await screen.findByRole('textbox', {
    name: 'Nome do personagem',
  })

  fireEvent.change(input, { target: { value: 'Kaelor' } })
  fireEvent.click(screen.getByRole('button', { name: 'Criar personagem' }))

  expect(
    await screen.findByRole('heading', { name: 'Substituir personagem?' }),
  ).toBeTruthy()
  expect(saveSpy).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: 'Substituir' }))
  await waitFor(() =>
    expect(saveSpy).toHaveBeenCalledWith('Kaelor', 'male-01', 'char-1'),
  )
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/game/entrance'),
  )
})

it('shows inline error on CHAR-02 and recovers via Criar personagem after a failed refresh', async () => {
  const saveSpy = vi
    .spyOn(characterApi, 'saveCharacter')
    .mockRejectedValueOnce(new characterApi.CharacterError('CHAR-02'))
    .mockRejectedValueOnce(new characterApi.CharacterError('CHAR-04'))
  const getSpy = vi
    .spyOn(characterApi, 'getCharacter')
    .mockRejectedValueOnce(new characterApi.CharacterError('CHAR-05'))
    .mockResolvedValueOnce({ character: null })

  renderCreation()
  const input = (await screen.findByRole('textbox', {
    name: 'Nome do personagem',
  })) as HTMLInputElement
  const diceButton = screen.getByRole('button', {
    name: 'Gerar nome aleatório',
  }) as HTMLButtonElement
  const submitButton = screen.getByRole('button', { name: 'Criar personagem' })

  fireEvent.change(input, { target: { value: 'Tarin' } })
  fireEvent.click(submitButton)
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Este nome já está em uso.',
  )

  fireEvent.change(input, { target: { value: 'Alven' } })
  fireEvent.click(submitButton)
  await waitFor(() => expect(input.disabled).toBe(true))
  expect(diceButton.disabled).toBe(true)
  expect(submitButton.textContent).toBe('Criar personagem')

  fireEvent.click(submitButton)
  await waitFor(() => expect(getSpy).toHaveBeenCalledTimes(2))
  await waitFor(() => expect(input.disabled).toBe(false))
  expect(diceButton.disabled).toBe(false)
  expect(saveSpy).toHaveBeenCalledTimes(2)
})
