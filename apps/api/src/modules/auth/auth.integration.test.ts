import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../../app.js'
import { createPool } from '../../database.js'
import { migrate } from '../../migrate.js'
import { verifyPassword } from './password.js'

const origin = 'https://example.test'
const password = 'travel123'
const schema = `auth_${randomUUID().replaceAll('-', '')}`
const database = process.env.TEST_DATABASE_URL
if (!database)
  throw new Error('TEST_DATABASE_URL is required for integration tests')
const admin = createPool(database)
const pool = createPool(database, { schema })
const app = buildApp({ auth: { pool, origins: [origin], secure: true } })

beforeAll(async () => {
  await Promise.all([migrate(admin, { schema }), migrate(admin, { schema })])
})

beforeEach(async () => {
  await pool.query('TRUNCATE users, sessions, auth_attempts')
})

afterAll(async () => {
  await app.close()
  await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
  await admin.end()
})

describe('database deployment', () => {
  it('creates tables in the requested schema and preserves data and migration history on rerun', async () => {
    const { rows: scope } = await pool.query(
      'SELECT current_schema() AS schema',
    )
    expect(scope).toEqual([{ schema }])
    const { rows: tables } = await admin.query(
      'SELECT tablename FROM pg_tables WHERE schemaname = $1 ORDER BY tablename',
      [schema],
    )
    expect(tables.map(({ tablename }) => tablename)).toEqual([
      'auth_attempts',
      'schema_migrations',
      'sessions',
      'users',
    ])
    await pool.query(
      "INSERT INTO users (username, password_hash) VALUES ('migration_test', 'test')",
    )
    await pool.query(
      "INSERT INTO schema_migrations (name) VALUES ('002-retired-test.sql')",
    )
    try {
      await migrate(admin, { schema })
      expect((await pool.query('SELECT username FROM users')).rows).toEqual([
        { username: 'migration_test' },
      ])
      expect(
        (await pool.query('SELECT name FROM schema_migrations ORDER BY name'))
          .rows,
      ).toEqual([{ name: '001-auth.sql' }, { name: '002-retired-test.sql' }])
    } finally {
      await pool.query(
        "DELETE FROM schema_migrations WHERE name = '002-retired-test.sql'",
      )
    }
  })

  it('reports a migrated database as ready', async () => {
    const response = await app.inject('/api/health/ready')
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ready' })
  })

  it('reports missing tables without affecting liveness', async () => {
    const empty = new URL(database!)
    empty.searchParams.set('options', '-c search_path=pg_catalog')
    const emptyPool = createPool(empty.href)
    const degraded = buildApp({ auth: { pool: emptyPool, origins: [origin] } })
    try {
      const ready = await degraded.inject('/api/health/ready')
      expect(ready.statusCode).toBe(503)
      expect(ready.json()).toEqual({ error: { code: 'HEALTH-01' } })
      expect((await degraded.inject('/api/health/live')).statusCode).toBe(200)
    } finally {
      await degraded.close()
    }
  })

  it('rolls back earlier statements when a migration fails', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'wayoflight-migrations-'))
    try {
      await writeFile(
        join(directory, '003-test.sql'),
        'CREATE TABLE migration_probe (id int);',
      )
      await writeFile(
        join(directory, '004-test.sql'),
        'SELECT * FROM missing_relation;',
      )
      await expect(
        migrate(pool, { directory: pathToFileURL(directory + sep) }),
      ).rejects.toThrow()
      const { rows } =
        await pool.query(`SELECT to_regclass('migration_probe') AS probe,
        count(*)::int AS applied FROM schema_migrations WHERE name IN ('003-test.sql', '004-test.sql')`)
      expect(rows).toEqual([{ probe: null, applied: 0 }])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})

function post(action: string, payload: object, headers = {}) {
  return app.inject({
    method: 'POST',
    url: `/api/auth/${action}`,
    payload,
    headers: { origin, ...headers },
  })
}

function register(username = 'traveler') {
  return post('register', {
    username,
    password,
    passwordConfirmation: password,
  })
}

function session(cookie: string) {
  return app.inject({ url: '/api/auth/session', headers: { cookie } })
}

describe('registration', () => {
  it('normalizes the username and stores only a password hash', async () => {
    const response = await register('  Traveler  ')
    expect(response.statusCode).toBe(201)
    expect(response.json()).toEqual({
      user: { id: expect.any(String), username: 'traveler' },
    })
    expect(response.headers['set-cookie']).toBeUndefined()
    const result = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM users',
    )
    const hash = result.rows[0]?.password_hash
    expect(hash).toMatch(/^\$argon2id\$/)
    expect(hash).not.toContain(password)
    expect(await verifyPassword(password, hash)).toBe(true)
  })

  it('returns field errors and leaves the database unchanged', async () => {
    const response = await post('register', {
      username: 'a!',
      password: 'short',
      passwordConfirmation: 'different',
    })
    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      error: {
        code: 'AUTH-08',
        fields: {
          username: 'length',
          password: 'minLength',
          passwordConfirmation: 'mismatch',
        },
      },
    })
    expect((await pool.query('SELECT id FROM users')).rowCount).toBe(0)
  })

  it('rejects concurrent duplicate names regardless of case', async () => {
    const attempts = await Promise.all([
      register('Traveler'),
      register('traveler'),
    ])
    expect(attempts.map((result) => result.statusCode).sort()).toEqual([
      201, 409,
    ])
    expect(
      attempts.find((result) => result.statusCode === 409)?.json(),
    ).toEqual({
      error: { code: 'AUTH-09', fields: { username: 'unavailable' } },
    })
    expect((await pool.query('SELECT id FROM users')).rowCount).toBe(1)
  })

  it('rejects a foreign or missing origin', async () => {
    for (const headers of [{ origin: 'https://other.example' }, {}]) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        headers,
        payload: {
          username: 'traveler',
          password,
          passwordConfirmation: password,
        },
      })
      expect(response.statusCode).toBe(403)
      expect(response.json()).toEqual({ error: { code: 'AUTH-10' } })
    }
  })
})

describe('login and session', () => {
  it.each(['123456', 'abcdefghijklmnop', 'í🔑 !ab'])(
    'registers and authenticates a password within the length limits',
    async (value) => {
      const credentials = { username: 'traveler', password: value }
      const registration = await post('register', {
        ...credentials,
        passwordConfirmation: value,
      })
      expect(registration.statusCode).toBe(201)
      expect((await post('login', credentials)).statusCode).toBe(200)
    },
  )

  it.each([
    ['', 'required'],
    ['12345', 'minLength'],
    ['12345678901234567', 'maxLength'],
  ])(
    'rejects passwords outside the length limits on both routes',
    async (value, reason) => {
      for (const action of ['register', 'login']) {
        const response = await post(action, {
          username: 'traveler',
          password: value,
          ...(action === 'register' && { passwordConfirmation: value }),
        })
        expect(response.statusCode).toBe(400)
        expect(response.json()).toMatchObject({
          error: { code: 'AUTH-08', fields: { password: reason } },
        })
      }
    },
  )

  it('uses one public error for unknown users and incorrect passwords', async () => {
    await register()
    for (const username of ['traveler', 'unknown']) {
      const response = await post('login', {
        username,
        password: 'wrong123',
      })
      expect(response.statusCode).toBe(401)
      expect(response.json()).toEqual({ error: { code: 'AUTH-01' } })
      expect(response.headers['set-cookie']).toBeUndefined()
    }
  })

  it('limits repeated login attempts', async () => {
    for (let attempt = 0; attempt < 12; attempt++) {
      const result = await post('login', { username: 'unknown', password })
      expect(result.statusCode).toBe(401)
    }
    const result = await post('login', { username: 'unknown', password })
    expect(result.statusCode).toBe(429)
    expect(result.json()).toEqual({ error: { code: 'AUTH-02' } })
    expect(result.headers['retry-after']).toBeTruthy()
  })

  it('limits repeated registration attempts', async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await post('register', {})).statusCode).toBe(400)
    }
    const result = await register()
    expect(result.statusCode).toBe(429)
    expect(result.json()).toEqual({ error: { code: 'AUTH-02' } })
  })

  it('tracks registration limits separately for clients behind the ingress', async () => {
    const proxied = buildApp({
      trustProxy: true,
      auth: { pool: createPool(database, { schema }), origins: [origin] },
    })
    const request = (ip: string) =>
      proxied.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: {},
        headers: { origin, 'x-forwarded-for': ip },
      })
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        expect((await request('192.0.2.1')).statusCode).toBe(400)
      }
      expect((await request('192.0.2.1')).statusCode).toBe(429)
      expect((await request('192.0.2.2')).statusCode).toBe(400)
    } finally {
      await proxied.close()
    }
  })

  it('uses a secure cookie, restores the session and invalidates it on logout', async () => {
    await register()
    const login = await post('login', { username: 'TRAVELER', password })
    expect(login.statusCode).toBe(200)
    const header = String(login.headers['set-cookie'])
    for (const attribute of [
      '__Host-wayoflight-session=',
      'HttpOnly',
      'Secure',
      'SameSite=Lax',
      'Path=/',
      'Max-Age=604800',
    ]) {
      expect(header).toContain(attribute)
    }
    const cookie = header.split(';')[0]!
    const stored = await pool.query<{ token_hash: string }>(
      'SELECT token_hash FROM sessions',
    )
    expect(stored.rows[0]?.token_hash).toMatch(/^[a-f0-9]{64}$/)
    expect(cookie).not.toContain(stored.rows[0]?.token_hash)
    expect((await session(cookie)).json()).toEqual(login.json())
    const logout = await post('logout', {}, { cookie })
    expect(logout.statusCode).toBe(204)
    expect(String(logout.headers['set-cookie'])).toContain(
      '__Host-wayoflight-session=;',
    )
    expect((await session(cookie)).statusCode).toBe(401)
    expect((await post('logout', {}, { cookie })).statusCode).toBe(204)
  })

  it('rejects absent and expired sessions', async () => {
    expect((await session('')).statusCode).toBe(401)
    await register()
    const login = await post('login', { username: 'traveler', password })
    const cookie = String(login.headers['set-cookie']).split(';')[0]!
    await pool.query(
      "UPDATE sessions SET expires_at = now() - interval '1 second'",
    )
    const response = await session(cookie)
    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ error: { code: 'AUTH-06' } })
  })
})
