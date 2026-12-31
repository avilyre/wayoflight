import type { Character } from '@/shared/lib/character'

import type { AcquiredItem } from '../feedback/acquired-item'

export class GatheringError extends Error {
  constructor(
    readonly code: string,
    readonly remainingMs?: number,
  ) {
    super(code)
  }
}

async function send<T>(action: string, body: object): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/characters/me/gathering/${action}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw new GatheringError('GAT-09')
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new GatheringError(
      result?.error?.code ?? 'GAT-08',
      result?.remainingMs,
    )
  }
  return response.json() as Promise<T>
}

export const gatheringApi = {
  start: (body: {
    characterId: string
    revision: number
    locationId: string
    areaId: string
    explorationRevision: number
    resourceId: string
    quantity: number
  }) =>
    send<{ gatheringId: string; durationMs: number; readyAt: string }>(
      'start',
      body,
    ),
  collect: (gatheringId: string, sequence: number) =>
    send<{
      character: Character
      acquired: AcquiredItem
      collected: number
      nextInMs: number | null
    }>('collect', { gatheringId, sequence }),
  stop: (gatheringId: string) =>
    send<{
      character: Character
      collected: number
      acquired: AcquiredItem | null
    }>('stop', { gatheringId }),
}
