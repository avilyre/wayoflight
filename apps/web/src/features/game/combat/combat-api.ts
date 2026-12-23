import type {
  Family,
  MasteryReward,
  Skill,
  SkillId,
} from '@/shared/lib/mastery'
import type { Character } from '@/shared/lib/character'
import type { AcquiredItem } from '../feedback/acquired-item'

export type Actor = 'player' | 'enemy'
export interface BattleEvent {
  kind: 'attack' | 'hit' | 'fleeFailed' | 'consume' | 'skill'
  amount?: number
  skillId?: SkillId
  hits?: number[]
  strengthened?: boolean
  upgraded?: boolean
  protection?: 'defensive_stance' | 'counterattack'
}

export interface Battle {
  id: string
  hp: number
  enemyId?: string
  revision: number
  initiative: {
    from: Record<Actor, number>
    to: Record<Actor, number>
    startedAt: number
    readyAt: number
    actor: Actor
  }
  event?: BattleEvent
  mastery?: {
    family: Family | null
    level: number
    protection?: SkillId
    marked?: boolean
    strengthened?: boolean
  }
  skills?: (Skill & { remaining: number; available: boolean })[]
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
  mastery?: MasteryReward
  gold: number
  experience: number
  items: (AcquiredItem & { id: string; claimed: boolean })[]
}

interface CharacterResponse {
  character: Character
}

type BattleResponse = CharacterResponse & { battle: Battle; result?: never }

export type CombatResponse =
  | BattleResponse
  | (CharacterResponse & {
      result: 'won'
      reward: Reward
      event?: BattleEvent
      battle?: never
    })
  | (CharacterResponse & {
      result: 'lost'
      event?: BattleEvent
      battle?: never
    })
  | (CharacterResponse & { result: 'fled'; battle?: never })

export type RewardResponse = CharacterResponse & { reward: Reward | null }

interface PageCommand {
  pageId: string
}

interface BattleCommand extends PageCommand {
  battleId: string
}

export type StartCommand = BattleCommand & {
  characterId: string
  revision: number
  locationId: string
  enemyId: string
}

export type OpenChestCommand = {
  rewardId: string
  characterId: string
  revision: number
  entryId: string
}

interface Commands {
  'combat/mastery-seen': [
    { characterId: string; family: Family; level: number },
    Record<string, never>,
  ]
  'combat/enter': [PageCommand, CharacterResponse]
  'combat/start': [StartCommand, BattleResponse]
  'combat/abort': [BattleCommand, Record<string, never>]
  'combat/sync': [BattleCommand, CombatResponse]
  'combat/action': [
    BattleCommand & { revision: number } & (
        | { action: 'attack' | 'flee' }
        | { action: 'skill'; skillId: SkillId }
        | { action: 'use'; entryId: string; quantity: number }
      ),
    CombatResponse,
  ]
  rewards: [undefined, RewardResponse]
  'rewards/claim': [{ rewardId: string; lineId: string }, RewardResponse]
  'rewards/close': [{ rewardId: string; abandon: boolean }, RewardResponse]
  'inventory/open': [OpenChestCommand, RewardResponse]
}

export class GameCommandError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

export function isUncertainGameCommand(code: string) {
  return ['COM-08', 'COM-06', 'REW-04'].includes(code)
}

export async function gameCommand<Path extends keyof Commands>(
  path: Path,
  ...[body, keepalive]: Path extends 'rewards'
    ? []
    : [Commands[Path][0], keepalive?: boolean]
): Promise<Commands[Path][1]> {
  let response: Response
  try {
    response = await fetch('/api/characters/me/' + path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      keepalive,
      signal: keepalive ? undefined : AbortSignal.timeout(10_000),
    })
  } catch {
    throw new GameCommandError('COM-08')
  }
  if (response.status === 401) throw new GameCommandError('AUTH-06')
  const data = await response.json().catch(() => {
    throw new GameCommandError('COM-08')
  })
  if (!response.ok) throw new GameCommandError(data?.error?.code ?? 'COM-06')
  if (!data || typeof data !== 'object') throw new GameCommandError('COM-08')
  return data
}
