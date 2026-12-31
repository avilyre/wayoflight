export interface LocationResource {
  id: string
  name: string
  description: string
  image: string
}

export interface LocationEnemy extends LocationResource {
  experienceReward: number
  goldReward: readonly [number, number]
}

export interface OutdoorLocation extends LocationResource {
  icon?: string
  entryAreaId: string
  areas: readonly ExplorationArea[]
  resources: readonly LocationResource[]
  enemies: readonly LocationEnemy[]
}

export class LocationError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

export async function getLocations(
  signal: AbortSignal,
): Promise<{ locations: readonly OutdoorLocation[] }> {
  const response = await fetch('/api/locations', { signal }).catch(
    (error: unknown) => {
      if (signal.aborted) throw error
      throw new LocationError('LOC-02')
    },
  )
  if (response.status === 401) throw new LocationError('AUTH-06')
  if (!response.ok) throw new LocationError('LOC-01')
  return response.json()
}

export interface Connection {
  id: string
  targetAreaId: string
  direction: 'forward' | 'back'
}

export interface ExplorationArea {
  id: string
  name: string
  image: string
  resourceIds: readonly string[]
  enemyIds: readonly string[]
  connections: readonly Connection[]
}

export interface ExplorationPosition {
  locationId: string | null
  areaId: string | null
  revision: number
  gathering?: { id: string; expiresAt: string } | null
}

const explorationPath = '/api/characters/me/exploration'

async function explorationRequest(
  url: string,
  init: RequestInit,
): Promise<ExplorationPosition> {
  const response = await fetch(url, init).catch((error: unknown) => {
    if (init.signal?.aborted) throw error
    throw new LocationError('EXP-05')
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new LocationError(body?.error?.code ?? 'EXP-05')
  }
  return response.json()
}

export function getExploration(signal?: AbortSignal) {
  return explorationRequest(explorationPath, { signal })
}

export function changeExploration(
  action: 'enter' | 'move' | 'exit',
  body: {
    locationId: string
    characterId: string
    revision: number
    areaId?: string
    connectionId?: string
  },
) {
  return explorationRequest(explorationPath + '/' + action, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}
