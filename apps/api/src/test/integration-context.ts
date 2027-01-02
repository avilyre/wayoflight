import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, expect } from 'vitest'
import { buildApp } from '../app.js'
import { createPool } from '../database.js'
import { migrate } from '../migrate.js'

export function integrationContext() {
  const origin = 'https://example.test'
  const password = 'travel123'
  const schema = `test_${randomUUID().replaceAll('-', '')}`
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
      'TRUNCATE users, sessions, auth_attempts, characters, character_items, character_gathering, character_combat, character_rewards, character_achievements, character_achievement_slots, character_masteries, character_exploration, market_listings, character_mail',
    )
  })

  afterAll(async () => {
    await app.close()
    await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`)
    await admin.end()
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

  return {
    admin,
    app,
    pool,
    schema,
    database,
    origin,
    password,
    post,
    register,
    signIn,
    create,
    read,
  }
}
