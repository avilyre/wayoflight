import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CityEntrance } from './city-entrance'
import type { OutdoorLocation } from './locations/location-api'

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

const locations: readonly OutdoorLocation[] = [
  {
    id: 'garden',
    name: 'Jardim',
    description: 'Grama baixa e cheia de surpresas.',
    image: 'city/garden',
    entryAreaId: 'entry',
    areas: [],
    resources: [],
    enemies: [],
  },
  {
    id: 'forest',
    name: 'Floresta',
    description: 'Densa floresta e misteriosa',
    image: 'city/forest',
    entryAreaId: 'entry',
    areas: [],
    resources: [],
    enemies: [],
  },
  {
    id: 'mine',
    name: 'Mina',
    description: 'Um lugar escuro e perigoso.',
    image: 'city/mine',
    entryAreaId: 'entry',
    areas: [],
    resources: [],
    enemies: [],
  },
  {
    id: 'ruins',
    name: 'Ruínas',
    description: 'Um lugar cheio de perigos',
    image: 'city/ruins',
    entryAreaId: 'entry',
    areas: [],
    resources: [],
    enemies: [],
  },
]

function renderEntrance() {
  const router = createMemoryRouter(
    [
      {
        path: '/game/entrance',
        loader: () => ({
          locations,
          position: { locationId: null, areaId: null, revision: 0 },
        }),
        element: <CityEntrance />,
      },
      { path: '/game/city', element: <h1>Interior da cidade</h1> },
    ],
    { initialEntries: ['/game/entrance'] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('CityEntrance', () => {
  it('renders hero, city header, Entrar CTA, and outdoor location cards', async () => {
    const router = renderEntrance()

    expect(
      await screen.findByRole('heading', { name: 'Vila de Oakhaven' }),
    ).toBeTruthy()
    expect(screen.getByText('Localização')).toBeTruthy()

    const outskirts = screen.getByRole('region', { name: 'Arredores' })
    expect(within(outskirts).getAllByRole('button')).toHaveLength(4)

    fireEvent.click(screen.getByRole('link', { name: /Entrar/ }))
    await screen.findByRole('heading', { name: 'Interior da cidade' })
    expect(router.state.location.pathname).toBe('/game/city')
  })
})
