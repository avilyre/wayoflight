import type { Character } from '@/shared/lib/character'
import type { AcquiredItem } from '../feedback/acquired-item'

export const mailTabs = [
  ['unread', 'Não lidos'],
  ['read', 'Lidos'],
] as const

export type MailTab = (typeof mailTabs)[number][0]

export interface CityStatus {
  mail: {
    hasUnread: boolean
  }
}

export interface MailReward {
  itemId: string
  name: string
  image: string
  stackable: boolean
  quantity: number
}

export interface MailEntry {
  id: string
  title: string
  paragraphs: string[]
  gold: number
  rewards: MailReward[]
  hasRewards: boolean
  read: boolean
  claimed: boolean
  createdAt: string
  expiresAt: string
}

export interface MailListResponse {
  characterId: string
  mails: MailEntry[]
  cityStatus: CityStatus
}

export interface MarkMailReadResponse {
  mail: MailEntry
  cityStatus: CityStatus
}

export interface ClaimMailResponse {
  character: Character
  mail: MailEntry
  acquiredItems: AcquiredItem[]
  acquiredGold: number
  cityStatus: CityStatus
}

export class MailRequestError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

async function requestMail<T>(
  path: string,
  body?: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const timeout = AbortSignal.timeout(10_000)
  try {
    const response = await fetch(`/api/characters/me/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body && JSON.stringify(body),
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    })
    if (response.status === 401) throw new MailRequestError('AUTH-06')
    const data = await response.json()
    if (!response.ok) throw new MailRequestError(data?.error?.code ?? 'MAIL-05')
    return data
  } catch (error) {
    if (error instanceof MailRequestError) throw error
    throw new MailRequestError('CHAR-10')
  }
}

export function readCityStatus(signal?: AbortSignal) {
  return requestMail<CityStatus>('city-status', undefined, signal)
}

export function readMail(signal?: AbortSignal) {
  return requestMail<MailListResponse>('mail', undefined, signal)
}

export function markMailRead(mailId: string, characterId: string) {
  return requestMail<MarkMailReadResponse>(`mail/${mailId}/read`, {
    characterId,
  })
}

export function claimMail(
  mailId: string,
  characterId: string,
  revision: number,
) {
  return requestMail<ClaimMailResponse>(`mail/${mailId}/claim`, {
    characterId,
    revision,
  })
}
