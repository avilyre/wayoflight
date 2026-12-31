import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthForm } from './auth-form'
import {
  CharacterSelection,
  requireSession,
  SessionError,
} from './character-selection'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  sessionStorage.clear()
})

function renderRoute(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/welcome', element: <h1>Menu principal</h1> },
      { path: '/register', element: <AuthForm key="register" register /> },
      { path: '/login', element: <AuthForm key="login" /> },
      {
        path: '/character-selection',
        element: (
          <CharacterSelection
            hasCharacter={false}
            card={<button type="button">Criar Personagem</button>}
          />
        ),
        loader: requireSession,
        errorElement: <SessionError />,
        hydrateFallbackElement: <p>Carregando…</p>,
      },
    ],
    { initialEntries: [path] },
  )
  render(
    <>
      <Toaster />
      <RouterProvider router={router} />
    </>,
  )
  return router
}

const user = { id: 'test-user', username: 'traveler' }
const password = 'travel123'

function fillCredentials(register = false) {
  fireEvent.change(screen.getByLabelText('Nome de usuário'), {
    target: { value: user.username },
  })
  fireEvent.change(screen.getByLabelText('Senha', { exact: true }), {
    target: { value: password },
  })
  if (register)
    fireEvent.change(screen.getByLabelText('Confirmação de senha'), {
      target: { value: password },
    })
}

describe('authentication screens', () => {
  it.each(['/login', '/register'])(
    'returns from %s using the page header',
    async (path) => {
      const router = renderRoute(path)
      expect(screen.queryAllByRole('link')).toHaveLength(0)
      fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
      await screen.findByRole('heading', { name: 'Menu principal' })
      expect(router.state.location.pathname).toBe('/welcome')
    },
  )

  it.each([
    ['/login', '12345', 'Use pelo menos 6 caracteres.'],
    ['/login', '12345678901234567', 'Use no máximo 16 caracteres.'],
    ['/register', '12345', 'Use pelo menos 6 caracteres.'],
    ['/register', '12345678901234567', 'Use no máximo 16 caracteres.'],
  ])('shows password length errors on %s', (path, value, message) => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    renderRoute(path)
    fillCredentials(path === '/register')
    fireEvent.change(screen.getByLabelText('Senha', { exact: true }), {
      target: { value },
    })
    fireEvent.click(
      screen.getByRole('button', {
        name: path === '/register' ? 'Cadastrar' : 'Entrar',
      }),
    )
    expect(screen.getByText(message)).toBeTruthy()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('restores login actions after a failed request', async () => {
    let complete!: (value: Response) => void
    const fetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          complete = resolve
        }),
    )
    vi.stubGlobal('fetch', fetch)
    renderRoute('/login')
    fillCredentials()
    const submit = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Entrar',
    })
    const back = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Voltar',
    })
    fireEvent.click(submit)
    expect(screen.getByRole('button', { name: 'Entrando' })).toBe(submit)
    expect(submit.querySelector('[data-slot="spinner"]')).toBeTruthy()
    expect(back.disabled).toBe(true)
    fireEvent.submit(submit.closest('form')!)
    expect(fetch).toHaveBeenCalledTimes(1)
    await act(async () =>
      complete(Response.json({ error: { code: 'AUTH-01' } }, { status: 401 })),
    )
    expect(await screen.findByText('AUTH-01')).toBeTruthy()
    expect(submit.disabled).toBe(false)
    expect(back.disabled).toBe(false)
    expect(submit.querySelector('[data-slot="spinner"]')).toBeNull()
  })

  it('identifies invalid fields without calling the API', () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    renderRoute('/register')
    const username = screen.getByLabelText('Nome de usuário')
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(screen.getByText('Informe seu usuário.')).toBeTruthy()
    expect(document.activeElement).toBe(username)
    expect(fetch).not.toHaveBeenCalled()
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Cadastrar' })
        .disabled,
    ).toBe(false)
    expect(document.querySelector('[data-slot="spinner"]')).toBeNull()
  })

  it('prevents duplicate submissions and shows a success message on login', async () => {
    let complete!: (value: Response) => void
    const fetch = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          complete = resolve
        }),
    )
    vi.stubGlobal('fetch', fetch)
    const router = renderRoute('/register')
    fillCredentials(true)
    const button = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Cadastrar',
    })
    const form = button.closest('form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(button.disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Cadastrando' })).toBe(button)
    expect(button.querySelector('[data-slot="spinner"]')).toBeTruthy()
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Voltar' })
        .disabled,
    ).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)
    await act(async () => complete(Response.json({ user }, { status: 201 })))
    expect(router.state.location.pathname).toBe('/login')
    const success = await screen.findByText('Conta criada com sucesso.')
    expect(success.closest('[data-sonner-toast]')?.textContent).not.toMatch(
      /AUTH-/,
    )
  })

  it.each([
    ['AUTH-01', 401, 'Usuário ou senha inválidos.'],
    ['AUTH-02', 429, 'Muitas tentativas. Aguarde alguns minutos.'],
  ])('shows the message and code %s', async (code, status, message) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ error: { code } }, { status })),
    )
    renderRoute('/login')
    fillCredentials()
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByText(message)).toBeTruthy()
    expect(screen.getByText(code)).toBeTruthy()
  })

  it('shows a duplicate username beside the field', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json(
          {
            error: { code: 'AUTH-09', fields: { username: 'unavailable' } },
          },
          { status: 409 },
        ),
      ),
    )
    renderRoute('/register')
    fillCredentials(true)
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(await screen.findByText('Usuário indisponível.')).toBeTruthy()
    expect(screen.queryByText('AUTH-09')).toBeNull()
  })

  it('shows the expiry code when a previously active session disappears', async () => {
    sessionStorage.setItem('wayoflight-had-session', 'yes')
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error: { code: 'AUTH-06' } }, { status: 401 }),
        ),
    )
    const router = renderRoute('/character-selection')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(await screen.findByText('AUTH-06')).toBeTruthy()
    expect(screen.getByText('Sessão expirada. Entre novamente.')).toBeTruthy()
  })

  it('offers retry after a network error and enables character creation after session recovery', async () => {
    let complete!: (value: Response) => void
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Network error'))
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            complete = resolve
          }),
      )
    vi.stubGlobal('fetch', fetch)
    renderRoute('/character-selection')
    expect(await screen.findByText('AUTH-03')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    const retry = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Tentando novamente',
    })
    expect(retry.disabled).toBe(true)
    expect(retry.querySelector('[data-slot="spinner"]')).toBeTruthy()
    await act(async () => complete(Response.json({ user })))
    const createCharacter = await screen.findByRole<HTMLButtonElement>(
      'button',
      {
        name: 'Criar Personagem',
      },
    )
    expect(createCharacter.disabled).toBe(false)
    expect(screen.queryByRole('button', { name: 'Novo personagem' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
