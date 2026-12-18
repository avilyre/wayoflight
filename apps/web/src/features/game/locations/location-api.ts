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
