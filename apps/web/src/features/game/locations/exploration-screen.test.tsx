import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { ExplorationScreen } from './exploration-screen'
import type { ExplorationArea, OutdoorLocation } from './location-api'
import { useExploration } from './use-exploration'

vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}))

const area: ExplorationArea = {
  id: 'garden_meadow',
  name: 'Campo Florido',
  image: 'city/garden_meadow',
  resourceIds: ['mat_leaves', 'mat_flax'],
  enemyIds: ['enemy_slime'],
  connections: [
    { id: 'garden_pond', targetAreaId: 'garden_pond', direction: 'forward' },
  ],
}

const location: OutdoorLocation = {
  id: 'loc_oakhaven_garden',
  name: 'Jardim',
  description: 'Grama baixa e cheia de surpresas.',
  image: 'city/garden',
  entryAreaId: 'garden_meadow',
  areas: [
    area,
    {
      id: 'garden_pond',
      name: 'Margem do Lago',
      image: 'city/garden_pond',
      resourceIds: ['mat_water'],
      enemyIds: ['enemy_wolf'],
      connections: [
        {
          id: 'garden_meadow',
          targetAreaId: 'garden_meadow',
          direction: 'back',
        },
      ],
    },
  ],
  resources: [
    {
      id: 'mat_leaves',
      name: 'Folhas',
      description: 'Folhas frescas.',
      image: 'materials/leaves',
    },
    {
      id: 'mat_flax',
      name: 'Linho',
      description: 'Fibras resistentes.',
      image: 'materials/flax',
    },
  ],
  enemies: [
    {
      id: 'enemy_slime',
      name: 'Slime',
      description: 'Gosma saltitante.',
      image: 'enemies/slime',
      experienceReward: 10,
      goldReward: [1, 2],
    },
  ],
}

function Harness({
  onSessionExpired,
  gathering,
}: {
  onSessionExpired?: () => void
  gathering?: { id: string; expiresAt: string } | null
}) {
  const exploration = useExploration(
    {
      locationId: location.id,
      areaId: area.id,
      revision: 1,
      gathering,
    },
    '11111111-1111-4111-8111-111111111111',
    onSessionExpired,
  )
  return (
    <ExplorationScreen
      area={area}
      location={location}
      exploration={exploration}
    />
  )
}

function stubMatchMedia(reduced: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: reduced })),
  )
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('ExplorationScreen and useExploration', () => {
  it('reveals resources one by one at one-second intervals and respects reduced motion', () => {
    vi.useFakeTimers()
    stubMatchMedia(false)

    render(<Harness />)

    expect(screen.getByText('Toque na lupa para buscar recursos.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Buscar recursos' }))
    expect(
      screen.getByRole('status', { name: 'Procurando recursos' }),
    ).toBeTruthy()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByText('Folhas')).toBeTruthy()
    expect(screen.queryByText('Linho')).toBeNull()

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(screen.getByText('Linho')).toBeTruthy()
  })

  it('reveals all resources immediately when reduced motion is preferred', () => {
    stubMatchMedia(true)

    render(<Harness />)
    fireEvent.click(screen.getByRole('button', { name: 'Buscar recursos' }))

    expect(screen.getByText('Folhas')).toBeTruthy()
    expect(screen.getByText('Linho')).toBeTruthy()
  })

  it('notifies session expiry on AUTH-06 when moving fails', async () => {
    stubMatchMedia(true)
    const onSessionExpired = vi.fn()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { code: 'AUTH-06' } }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    )

    render(<Harness onSessionExpired={onSessionExpired} />)

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Avançar para Margem do Lago' }),
      )
    })

    expect(toast.error).toHaveBeenCalledWith(
      'Sua sessão expirou. Entre novamente.',
      { description: 'AUTH-06' },
    )
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
  })
})
