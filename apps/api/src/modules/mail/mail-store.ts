import { randomUUID } from 'node:crypto'
import type { Pool, PoolClient } from 'pg'
import { maxPostgresInteger } from '../inventory/inventory-engine.js'
import {
  MailError,
  mailRetentionDays,
  validateMailRewards,
  type MailRewardEntry,
} from './mail-engine.js'

export interface CharacterMailRow {
  id: string
  characterId: string
  title: string
  body: string
  gold: number
  rewards: MailRewardEntry[]
  readAt: Date | null
  claimedAt: Date | null
  createdAt: Date
  expiresAt: Date
}

export interface SendCharacterMailInput {
  title: string
  body: string
  gold?: number
  rewards?: readonly MailRewardEntry[]
}

const columns = `id, character_id AS "characterId", title, body, gold, rewards,
  read_at AS "readAt", claimed_at AS "claimedAt",
  created_at AS "createdAt", expires_at AS "expiresAt"`

/** Reusable helper for backend domains to deliver a mail to a character. */
export async function sendCharacterMail(
  client: Pool | PoolClient,
  characterId: string,
  input: SendCharacterMailInput,
): Promise<CharacterMailRow> {
  const title = input.title.trim()
  const body = input.body.trim()
  const gold = input.gold ?? 0
  if (
    !title ||
    !body ||
    !Number.isInteger(gold) ||
    gold < 0 ||
    gold > maxPostgresInteger
  )
    throw new MailError('MAIL-01')
  const rewards = validateMailRewards(input.rewards ?? [])
  const result = await client.query<CharacterMailRow>(
    `INSERT INTO character_mail
      (id, character_id, title, body, gold, rewards, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, clock_timestamp() + ($7 * interval '1 day'))
     RETURNING ${columns}`,
    [
      randomUUID(),
      characterId,
      title,
      body,
      gold,
      JSON.stringify(rewards),
      mailRetentionDays,
    ],
  )
  return result.rows[0]!
}

export async function deleteExpiredMail(
  client: Pool | PoolClient,
  characterId?: string,
) {
  if (characterId) {
    await client.query(
      'DELETE FROM character_mail WHERE character_id = $1 AND expires_at <= now()',
      [characterId],
    )
    return
  }
  await client.query('DELETE FROM character_mail WHERE expires_at <= now()')
}

export async function hasUnreadMail(
  client: Pool | PoolClient,
  characterId: string,
): Promise<boolean> {
  const result = await client.query<{ hasUnread: boolean }>(
    `SELECT EXISTS (
      SELECT 1 FROM character_mail
      WHERE character_id = $1 AND read_at IS NULL AND expires_at > now()
    ) AS "hasUnread"`,
    [characterId],
  )
  return Boolean(result.rows[0]?.hasUnread)
}

export async function readCityStatusForUser(
  client: Pool | PoolClient,
  userId: string,
): Promise<{ characterId: string; mail: { hasUnread: boolean } } | null> {
  const result = await client.query<{
    characterId: string
    hasUnread: boolean
  }>(
    `SELECT
      c.id AS "characterId",
      EXISTS (
        SELECT 1 FROM character_mail m
        WHERE m.character_id = c.id AND m.read_at IS NULL AND m.expires_at > now()
      ) AS "hasUnread"
     FROM characters c
     WHERE c.user_id = $1`,
    [userId],
  )
  const row = result.rows[0]
  if (!row) return null
  return {
    characterId: row.characterId,
    mail: { hasUnread: row.hasUnread },
  }
}

export async function readActiveMail(
  client: Pool | PoolClient,
  characterId: string,
): Promise<CharacterMailRow[]> {
  await deleteExpiredMail(client, characterId)
  const result = await client.query<CharacterMailRow>(
    `SELECT ${columns}
     FROM character_mail
     WHERE character_id = $1 AND expires_at > now()
     ORDER BY created_at DESC, id DESC`,
    [characterId],
  )
  return result.rows
}

export async function lockMail(
  client: PoolClient,
  characterId: string,
  mailId: string,
): Promise<CharacterMailRow | undefined> {
  const result = await client.query<CharacterMailRow>(
    `SELECT ${columns}
     FROM character_mail
     WHERE id = $1 AND character_id = $2 AND expires_at > now()
     FOR UPDATE`,
    [mailId, characterId],
  )
  return result.rows[0]
}

export async function markMailRead(
  client: PoolClient,
  mailId: string,
): Promise<CharacterMailRow> {
  const result = await client.query<CharacterMailRow>(
    `UPDATE character_mail
     SET read_at = COALESCE(read_at, now())
     WHERE id = $1
     RETURNING ${columns}`,
    [mailId],
  )
  return result.rows[0]!
}

export async function markMailClaimed(
  client: PoolClient,
  mailId: string,
): Promise<CharacterMailRow> {
  const result = await client.query<CharacterMailRow>(
    `UPDATE character_mail
     SET read_at = COALESCE(read_at, now()),
         claimed_at = COALESCE(claimed_at, now())
     WHERE id = $1
     RETURNING ${columns}`,
    [mailId],
  )
  return result.rows[0]!
}
