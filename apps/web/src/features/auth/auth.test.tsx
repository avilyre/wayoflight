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
      { path: '/register', element: <AuthForm key="register" register /> },
      { path: '/login', element: <AuthForm key="login" /> },
      {
        path: '/character-selection',
        element: <CharacterSelection />,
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
const password = 'a long test password'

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
  it('identifies invalid fields without calling the API', () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    renderRoute('/register')
    const username = screen.getByLabelText('Nome de usuário')
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }))
    expect(screen.getByText('Informe seu usuário.')).toBeTruthy()
    expect(document.activeElement).toBe(username)
    expect(fetch).not.toHaveBeenCalled()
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
    expect(fetch).toHaveBeenCalledTimes(1)
    await act(async () => complete(Response.json({ user }, { status: 201 })))
    expect(router.state.location.pathname).toBe('/login')
    expect(await screen.findByText('Conta criada com sucesso.')).toBeTruthy()
    expect(screen.queryByText(/^AUTH-/)).toBeNull()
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

  it('offers retry after a network error and displays disabled character controls', async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Network error'))
      .mockResolvedValueOnce(Response.json({ user }))
    vi.stubGlobal('fetch', fetch)
    renderRoute('/character-selection')
    expect(await screen.findByText('AUTH-03')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name: /Continuar/ })
          .disabled,
      ).toBe(true),
    )
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Novo personagem' })
        .disabled,
    ).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
