import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import rootManifest from '../../../../package.json'
import { routes } from './app'
import { LoadingScreen } from './loading-screen'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('renders the branded loading screen without progress bar, menu controls, or version', () => {
  const { container } = render(<LoadingScreen />)

  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Caminho da Luz',
  )
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()

  const status = screen.getByRole('status')
  expect(status.textContent).toBe('Carregando')
  expect(screen.queryByRole('progressbar')).toBeNull()

  const dots = container.querySelectorAll('.activity-dot')
  expect(dots).toHaveLength(3)
  const firstDot = dots.item(0)
  expect(firstDot).toBeTruthy()
  if (firstDot) {
    expect(
      status.compareDocumentPosition(firstDot) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  }

  expect(screen.queryByText(`v${rootManifest.version}`)).toBeNull()
  expect(screen.queryAllByRole('button')).toHaveLength(0)
  expect(screen.queryAllByRole('link')).toHaveLength(0)
})

it('renders LoadingScreen as the root HydrateFallback while a route loader is pending', () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          )
        }),
    ),
  )

  const router = createMemoryRouter(routes, {
    initialEntries: ['/character-selection'],
  })
  render(<RouterProvider router={router} />)

  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Caminho da Luz',
  )
  expect(screen.getByRole('status').textContent).toBe('Carregando')
  router.dispose()
})
