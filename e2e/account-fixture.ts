import { randomBytes } from 'node:crypto'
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
