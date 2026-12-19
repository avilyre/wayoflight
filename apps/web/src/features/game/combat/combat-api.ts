import type { Character } from '@/shared/lib/character'
import type { AcquiredItem } from '../feedback/acquired-item'

export type Actor = 'player' | 'enemy'
export interface Battle {
  id: string
  hp: number
  revision: number
  initiative: {
    from: Record<Actor, number>
    to: Record<Actor, number>
    startedAt: number
    readyAt: number
    actor: Actor
  }
  event?: { kind: 'attack' | 'hit' | 'fleeFailed' | 'consume'; amount?: number }
  enemy: {
    name: string
    hp: number
    image: string
    strength: number
    defense: number
    speed: number
  }
  chance: number
  phase: 'searching' | 'fighting'
  canAct: boolean
  nextInMs: number
  now: number
}

export interface Reward {
  id: string
  source: 'combat' | 'chest'
  gold: number
  experience: number
  items: (AcquiredItem & { id: string; claimed: boolean })[]
}

export interface CombatResponse {
  character: Character
  battle?: Battle
  result?: 'won' | 'lost' | 'fled'
  reward?: Reward | null
}

export class GameCommandError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

export async function gameCommand(
  path: string,
  body?: object,
  keepalive = false,
): Promise<CombatResponse> {
  let response: Response
  try {
    response = await fetch(
      '/api/characters/me/' + path,
      body && {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        keepalive,
        signal: keepalive ? undefined : AbortSignal.timeout(10_000),
      },
    )
  } catch {
    throw new GameCommandError('COM-08')
  }
  const data = await response.json()
  if (!response.ok) throw new GameCommandError(data.error?.code ?? 'COM-06')
  return data
}
