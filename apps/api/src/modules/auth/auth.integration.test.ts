import { randomUUID } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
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
  await pool.query(
    'TRUNCATE users, sessions, auth_attempts, characters, character_items',
  )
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
      'character_items',
      'characters',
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
      ).toEqual([
        { name: '001-auth.sql' },
        { name: '002-characters.sql' },
        { name: '002-retired-test.sql' },
        { name: '003-inventory.sql' },
      ])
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

describe('character creation', () => {
  async function signIn(username: string) {
    expect((await register(username)).statusCode).toBe(201)
    const login = await post('login', { username, password })
    expect(login.statusCode).toBe(200)
    return login.cookies.map(({ name, value }) => `${name}=${value}`).join('; ')
  }

  function create(
    cookie: string,
    name: string,
    replaceCharacterId: string | null = null,
    extra = {},
  ) {
    return app.inject({
      method: 'POST',
      url: '/api/characters',
      headers: { origin, cookie },
      payload: { name, modelId: 'male-01', replaceCharacterId, ...extra },
    })
  }

  function read(cookie: string, endpoint = 'me') {
    return app.inject({
      url: `/api/characters/${endpoint}`,
      headers: { cookie },
    })
  }

  it('persists server-owned defaults and generates a name outside the occupied names', async () => {
    const cookie = await signIn('traveler')
    expect((await read(cookie)).json()).toEqual({ character: null })
    expect((await read(cookie, 'creation')).json()).toEqual({
      modelId: 'male-01',
      initialAttributes: { strength: 30, defense: 30, speed: 30 },
      currentCharacterId: null,
    })
    const response = await create(cookie, 'Eldrin')
    expect(response.statusCode).toBe(201)
    const { character } = response.json()
    expect(character).toEqual({
      id: expect.any(String),
      name: 'Eldrin',
      modelId: 'male-01',
      level: 1,
      experience: 0,
      strength: 30,
      defense: 30,
      speed: 30,
      currentHp: 5,
      maxHp: 100,
      gold: 0,
      inventory: [
        expect.objectContaining({ itemId: 'weapon_simple_sword', quantity: 1 }),
        expect.objectContaining({ itemId: 'armor_simple', quantity: 1 }),
        expect.objectContaining({ itemId: 'cons_health_potion', quantity: 5 }),
      ],
      baseAttributes: { strength: 30, defense: 30, speed: 30 },
      equipment: { weapon: null, armor: null },
      inventoryCapacity: 10,
      inventoryRevision: 0,
      createdAt: expect.any(String),
    })
    expect((await read(cookie)).json()).toEqual({ character })
    const suggested = await read(cookie, 'random-name?exclude=Tarin')
    expect(suggested.statusCode).toBe(200)
    expect(suggested.json().name).toMatch(/^[A-Za-z]{3,20}$/)
    expect(['eldrin', 'tarin']).not.toContain(
      suggested.json().name.toLowerCase(),
    )
  })

  it.each(['production', 'preview', 'development'])(
    'controls the kit in %s',
    async (environment) => {
      const cookie = await signIn('traveler')
      vi.stubEnv('NODE_ENV', environment)
      try {
        const response = await create(cookie, 'Eldrin')
        expect(response.statusCode).toBe(201)
        expect(response.json().character.currentHp).toBe(5)
        expect(response.json().character.inventory).toHaveLength(
          environment === 'development' ? 3 : 0,
        )
      } finally {
        vi.unstubAllEnvs()
      }
    },
  )

  it('serializes inventory commands and preserves the official character across requests', async () => {
    const cookie = await signIn('traveler')
    const otherCookie = await signIn('pilgrim')
    const { character } = (await create(cookie, 'Eldrin')).json()
    const other = (await create(otherCookie, 'Tarin')).json().character
    const [sword, , potion] = character.inventory
    function command(
      action: string,
      entryId: string,
      revision: number,
      extra = {},
      session = cookie,
    ) {
      return app.inject({
        method: 'POST',
        url: `/api/characters/me/inventory/${action}`,
        headers: { origin, cookie: session },
        payload: { characterId: character.id, entryId, revision, ...extra },
      })
    }
    async function rejects(
      result: ReturnType<typeof command>,
      status: number,
      code: string,
    ) {
      const response = await result
      expect(response.statusCode).toBe(status)
      expect(response.json()).toEqual({ error: { code } })
    }
    await rejects(command('equip', sword.id, 0, {}, ''), 401, 'AUTH-06')
    await rejects(command('equip', sword.id, 0, {}, otherCookie), 409, 'INV-03')
    await rejects(command('equip', other.inventory[0].id, 0), 404, 'INV-02')
    await rejects(
      command('equip', sword.id, 0, { strength: 99 }),
      400,
      'INV-01',
    )
    await rejects(command('equip', potion.id, 0), 409, 'INV-05')
    const equipped = await command('equip', sword.id, 0)
    expect(equipped.statusCode).toBe(200)
    expect(equipped.json().character).toMatchObject({
      strength: 33,
      inventoryRevision: 1,
    })
    await rejects(
      command('discard', sword.id, 1, { quantity: 1 }),
      409,
      'INV-07',
    )
    const uses = await Promise.all([
      command('use', potion.id, 1, { quantity: 2 }),
      command('use', potion.id, 1, { quantity: 2 }),
    ])
    expect(uses.map((response) => response.statusCode).sort()).toEqual([
      200, 409,
    ])
    expect(
      uses.find((response) => response.statusCode === 409)?.json(),
    ).toEqual({ error: { code: 'INV-03' } })
    await rejects(
      command('discard', potion.id, 2, { quantity: 4 }),
      409,
      'INV-04',
    )
    await rejects(command('use', potion.id, 2, { quantity: 3 }), 409, 'INV-10')
    await rejects(command('use', potion.id, 2, { quantity: 4 }), 409, 'INV-04')
    for (const quantity of [null, 0, -1, 1.5, '2']) {
      await rejects(command('use', potion.id, 2, { quantity }), 400, 'INV-01')
    }
    const current = (await read(cookie)).json().character
    expect(current).toMatchObject({
      currentHp: 65,
      inventoryRevision: 2,
      strength: 33,
    })
    expect(current.inventory).toContainEqual(
      expect.objectContaining({ id: potion.id, quantity: 3 }),
    )
    const replacement = await create(cookie, 'Kaelor', character.id)
    expect(replacement.statusCode).toBe(201)
    expect(
      (
        await pool.query(
          'SELECT id FROM character_items WHERE character_id = $1',
          [character.id],
        )
      ).rowCount,
    ).toBe(0)
  })

  it('swaps gear in a full backpack and blocks consuming at maximum HP', async () => {
    const cookie = await signIn('traveler')
    const { character } = (await create(cookie, 'Eldrin')).json()
    const [sword, , potion] = character.inventory
    function command(action: string, entryId: string, revision: number) {
      return app.inject({
        method: 'POST',
        url: `/api/characters/me/inventory/${action}`,
        headers: { origin, cookie },
        payload: { characterId: character.id, entryId, revision },
      })
    }
    expect((await command('equip', sword.id, 0)).statusCode).toBe(200)
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO character_items (id, character_id, item_id, quantity)
       SELECT gen_random_uuid(), $1, 'weapon_simple_sword', 1
       FROM generate_series(1, 8) RETURNING id`,
      [character.id],
    )
    const fullBackpack = (await read(cookie)).json().character
    expect(fullBackpack.equipment.weapon.projectedAttributes).toBeNull()
    const blocked = await command('unequip', sword.id, 1)
    expect(blocked.statusCode).toBe(409)
    expect(blocked.json()).toEqual({ error: { code: 'INV-08' } })
    const replacement = rows[0]!.id
    const swap = await command('equip', replacement, 1)
    expect(swap.statusCode).toBe(200)
    const swapped = swap.json().character
    expect(swapped.inventory).toHaveLength(10)
    expect(swapped.equipment.weapon.id).toBe(replacement)
    expect(swapped.inventory).toContainEqual(
      expect.objectContaining({ id: sword.id }),
    )
    expect((await read(cookie)).json().character).toEqual(swapped)
    for (let revision = 2; revision < 6; revision++)
      expect((await command('use', potion.id, revision)).statusCode).toBe(200)
    const full = await command('use', potion.id, 6)
    expect(full.statusCode).toBe(409)
    expect(full.json()).toEqual({ error: { code: 'INV-06' } })
    const state = (await read(cookie)).json().character
    expect(state).toMatchObject({ currentHp: 100, inventoryRevision: 6 })
    expect(state.inventory).toContainEqual(
      expect.objectContaining({ id: potion.id, quantity: 1 }),
    )
  })

  it('rolls back name conflicts, rejects stale confirmation and allows reuse and release', async () => {
    const first = await signIn('traveler')
    const second = await signIn('pilgrim')
    const old = (await create(first, 'Tarin')).json().character
    expect((await create(second, 'Eldrin')).statusCode).toBe(201)
    const occupied = await create(first, 'ELDRIN', old.id)
    expect(occupied.statusCode).toBe(409)
    expect(occupied.json()).toEqual({ error: { code: 'CHAR-02' } })
    expect((await read(first)).json().character).toEqual(old)
    const restarted = await create(first, 'tARIN', old.id)
    expect(restarted.statusCode).toBe(201)
    const current = restarted.json().character
    expect(current.id).not.toBe(old.id)
    expect(current.name).toBe('tARIN')
    const stale = await create(first, 'Kaelor', old.id)
    expect(stale.statusCode).toBe(409)
    expect(stale.json()).toEqual({ error: { code: 'CHAR-04' } })
    expect((await create(first, 'Kaelor', current.id)).statusCode).toBe(201)
    expect(
      (await create(second, 'TARIN', (await read(second)).json().character.id))
        .statusCode,
    ).toBe(201)
  })

  it('serializes competing writes for the same account and across accounts', async () => {
    const first = await signIn('traveler')
    const second = await signIn('pilgrim')
    const same = await Promise.all([
      create(first, 'Eldrin'),
      create(first, 'Tarin'),
    ])
    expect(same.map((result) => result.statusCode).sort()).toEqual([201, 409])
    expect(same.find((result) => result.statusCode === 409)?.json()).toEqual({
      error: { code: 'CHAR-04' },
    })
    const firstId = (await read(first)).json().character.id
    const across = await Promise.all([
      create(first, 'Kaelor', firstId),
      create(second, 'KAELOR'),
    ])
    expect(across.map((result) => result.statusCode).sort()).toEqual([201, 409])
    expect(across.find((result) => result.statusCode === 409)?.json()).toEqual({
      error: { code: 'CHAR-02' },
    })
  })

  it('enforces ownership, origin, payload and the ASCII name rule', async () => {
    const cookie = await signIn('traveler')
    const forbidden = await app.inject({
      method: 'POST',
      url: '/api/characters',
      headers: { cookie },
      payload: {},
    })
    expect(forbidden.statusCode).toBe(403)
    expect(forbidden.json()).toEqual({ error: { code: 'AUTH-10' } })
    const missing = await read('')
    expect(missing.statusCode).toBe(401)
    expect(missing.json()).toEqual({ error: { code: 'AUTH-06' } })
    for (const name of [
      'Ab',
      'A'.repeat(21),
      'João',
      'A B',
      'ABC\n',
      'Ab1',
      'A_B',
    ]) {
      const invalid = await create(cookie, name)
      expect(invalid.statusCode).toBe(400)
      expect(invalid.json()).toEqual({ error: { code: 'CHAR-01' } })
    }
    const model = await create(cookie, 'Kael', null, { modelId: 'unknown' })
    expect(model.statusCode).toBe(400)
    expect(model.json()).toEqual({ error: { code: 'CHAR-03' } })
    const injected = await create(cookie, 'Kael', null, { gold: 100 })
    expect(injected.statusCode).toBe(400)
    expect(injected.json()).toEqual({ error: { code: 'CHAR-09' } })
    const other = await signIn('pilgrim')
    const existing = (await create(other, 'Tarin')).json().character
    const foreign = await create(cookie, 'Kael', existing.id)
    expect(foreign.statusCode).toBe(409)
    expect(foreign.json()).toEqual({ error: { code: 'CHAR-04' } })
    expect((await read(other)).json().character).toEqual(existing)
  })
})
