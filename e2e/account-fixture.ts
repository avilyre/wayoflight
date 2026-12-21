import { createHash, randomBytes } from 'node:crypto'
import process from 'node:process'
import { expect, type APIRequestContext } from '@playwright/test'
import { createPool } from '../apps/api/src/database'
import { hashPassword } from '../apps/api/src/modules/auth/password'

export async function loginFixtureAccount(
  request: APIRequestContext,
  origin: string,
) {
  const connection = process.env.E2E_DATABASE_URL
  if (!connection)
    throw new Error(
      'E2E_DATABASE_URL must point to the disposable E2E database',
    )

  const suffix = randomBytes(6).toString('hex')
  const username = `fixture_${suffix}`
  const password = 'travel123'
  const pool = createPool(connection, { schema: 'public' })
  try {
    // Fixture logins share a loopback IP. Reset only their login bucket so
    // unrelated browser scenarios do not consume the authentication test budget.
    const host = new URL(origin).hostname
    const loopback =
      host === 'localhost' ? '127.0.0.1' : host.replace(/^\[(.*)\]$/, '$1')
    if (loopback === '127.0.0.1' || loopback === '::1') {
      const key = createHash('sha256').update(`login:${loopback}`).digest('hex')
      await pool.query('DELETE FROM auth_attempts WHERE key = $1', [key])
    }
    await pool.query(
      'INSERT INTO users (username, password_hash) VALUES ($1, $2)',
      [username, await hashPassword(password)],
    )
  } finally {
    await pool.end()
  }
  const login = await request.post('/api/auth/login', {
    headers: { origin },
    data: { username, password },
  })
  expect(login.status()).toBe(200)
  return suffix
}

export async function acknowledgeFixtureAchievements(
  request: APIRequestContext,
  origin: string,
) {
  const response = await request.get('/api/characters/me/achievements')
  expect(response.status()).toBe(200)
  const { characterId, revision, achievements } = await response.json()
  const achievementIds = achievements
    .filter((item: { acknowledged: boolean }) => !item.acknowledged)
    .map((item: { id: string }) => item.id)
  if (!achievementIds.length) return
  const acknowledgement = await request.post(
    '/api/characters/me/achievements/acknowledge',
    {
      headers: { origin },
      data: { characterId, revision, achievementIds },
    },
  )
  expect(acknowledgement.status()).toBe(200)
}
