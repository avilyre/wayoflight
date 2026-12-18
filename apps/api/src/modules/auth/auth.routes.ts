import { characterRoutes } from '../characters/character.routes.js'
import { locationRoutes } from '../locations/location.routes.js'
import cookie from '@fastify/cookie'
import { createHash, randomBytes } from 'node:crypto'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { hashPassword, verifyPassword } from './password.js'

const minPasswordLength = 6
const maxPasswordLength = 16

export interface AuthOptions {
  pool: Pool
  origins: string[]
  secure?: boolean
}

interface User {
  id: string
  username: string
}

const sessionSeconds = 7 * 24 * 60 * 60
const windowSeconds = 600
const hash = (value: string) => createHash('sha256').update(value).digest('hex')

function failure(
  request: FastifyRequest,
  reply: FastifyReply,
  status: number,
  code: string,
  fields?: Record<string, string>,
) {
  const detail = { status, code }
  if (status >= 500) request.log.error(detail, 'Authentication request failed')
  else request.log.info(detail, 'Authentication request rejected')
  return reply
    .code(status)
    .send({ error: { code, ...(fields ? { fields } : {}) } })
}

export const authRoutes: FastifyPluginAsync<AuthOptions> = async (
  app,
  { pool, origins, secure = false },
) => {
  await app.register(cookie)
  const cookieName = secure ? '__Host-wayoflight-session' : 'wayoflight-session'
  const cookieOptions = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure,
  } as const

  app.addHook('onRequest', async (request, reply) => {
    reply.header('cache-control', 'no-store')
    if (
      request.method === 'POST' &&
      !origins.some((origin) => origin === request.headers.origin)
    ) {
      return failure(request, reply, 403, 'AUTH-10')
    }
  })
  app.addHook('onClose', async () => {
    await pool.end()
  })
  app.setErrorHandler((error, request, reply) => {
    const status =
      error instanceof Error &&
      'statusCode' in error &&
      typeof error.statusCode === 'number'
        ? error.statusCode
        : undefined
    if (status && status >= 400 && status < 500) {
      return failure(request, reply, status, 'AUTH-08')
    }
    const code = request.routeOptions.url?.endsWith('/register')
      ? 'AUTH-04'
      : request.routeOptions.url?.endsWith('/logout')
        ? 'AUTH-07'
        : 'AUTH-05'
    return failure(request, reply, 500, code)
  })

  async function consumeAttempt(scope: string, limit: number) {
    const key = hash(scope)
    // Remove expired entries as traffic arrives, with no background job to manage.
    await pool.query('DELETE FROM auth_attempts WHERE expires_at < now()')
    const result = await pool.query<{ attempts: number }>(
      `
      INSERT INTO auth_attempts (key, attempts, expires_at)
      VALUES ($1, 1, now() + $2 * interval '1 second')
      ON CONFLICT (key) DO UPDATE SET
        attempts = CASE WHEN auth_attempts.expires_at <= now() THEN 1 ELSE LEAST(auth_attempts.attempts + 1, $3 + 1) END,
        expires_at = CASE WHEN auth_attempts.expires_at <= now() THEN EXCLUDED.expires_at ELSE auth_attempts.expires_at END
      RETURNING attempts
    `,
      [key, windowSeconds, limit],
    )
    return (result.rows[0]?.attempts ?? 0) <= limit
  }

  async function allowAttempt(
    request: FastifyRequest,
    reply: FastifyReply,
    operation: 'login' | 'register',
  ) {
    const limit = operation === 'register' ? 5 : 12
    if (await consumeAttempt(`${operation}:${request.ip}`, limit)) return true
    reply.header('retry-after', windowSeconds)
    failure(request, reply, 429, 'AUTH-02')
    return false
  }

  function credentials(body: unknown, register: boolean) {
    const input =
      body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
    const rawUsername =
      typeof input.username === 'string' ? input.username.trim() : ''
    const username = rawUsername.toLowerCase()
    const password = typeof input.password === 'string' ? input.password : ''
    const fields: Record<string, string> = {}
    if (!username) fields.username = 'required'
    else if (username.length < 3 || username.length > 24)
      fields.username = 'length'
    else if (!/^[a-zA-Z0-9_]+$/.test(rawUsername)) fields.username = 'format'
    const length = [...password].length
    if (!length) fields.password = 'required'
    else if (length > maxPasswordLength) fields.password = 'maxLength'
    else if (length < minPasswordLength) fields.password = 'minLength'
    if (register && !input.passwordConfirmation)
      fields.passwordConfirmation = 'required'
    else if (register && input.passwordConfirmation !== password)
      fields.passwordConfirmation = 'mismatch'
    return { username, password, fields }
  }

  app.post('/auth/register', { bodyLimit: 4096 }, async (request, reply) => {
    if (!(await allowAttempt(request, reply, 'register'))) return reply
    const { username, password, fields } = credentials(request.body, true)
    if (Object.keys(fields).length)
      return failure(request, reply, 400, 'AUTH-08', fields)
    const result = await pool.query<User>(
      `
      INSERT INTO users (username, password_hash) VALUES ($1, $2)
      ON CONFLICT (username) DO NOTHING RETURNING id, username
    `,
      [username, await hashPassword(password)],
    )
    const user = result.rows[0]
    if (!user)
      return failure(request, reply, 409, 'AUTH-09', {
        username: 'unavailable',
      })
    return reply.code(201).send({ user })
  })

  app.post('/auth/login', { bodyLimit: 4096 }, async (request, reply) => {
    if (!(await allowAttempt(request, reply, 'login'))) return reply
    const { username, password, fields } = credentials(request.body, false)
    if (Object.keys(fields).length)
      return failure(request, reply, 400, 'AUTH-08', fields)
    const result = await pool.query<User & { password_hash: string }>(
      'SELECT id, username, password_hash FROM users WHERE username = $1',
      [username],
    )
    const user = result.rows[0]
    if (!(await verifyPassword(password, user?.password_hash)) || !user) {
      return failure(request, reply, 401, 'AUTH-01')
    }
    const token = randomBytes(32).toString('base64url')
    const previous = request.cookies[cookieName]
    // Rotate the session tied to this browser when signing in again.
    await pool.query(
      `
      WITH previous AS (DELETE FROM sessions WHERE token_hash = $1)
      INSERT INTO sessions (user_id, token_hash, expires_at)
      VALUES ($2, $3, now() + $4 * interval '1 second')
    `,
      [previous ? hash(previous) : null, user.id, hash(token), sessionSeconds],
    )
    reply.setCookie(cookieName, token, {
      ...cookieOptions,
      maxAge: sessionSeconds,
    })
    return { user: { id: user.id, username: user.username } }
  })

  async function sessionUser(request: FastifyRequest) {
    const token = request.cookies[cookieName]
    if (!token) return undefined
    const result = await pool.query<User>(
      `
      SELECT users.id, users.username FROM sessions
      JOIN users ON users.id = sessions.user_id
      WHERE sessions.token_hash = $1 AND sessions.expires_at > now()
    `,
      [hash(token)],
    )
    return result.rows[0]
  }

  await app.register(locationRoutes, { sessionUser })

  await app.register(characterRoutes, {
    prefix: '/characters',
    pool,
    sessionUser,
    consumeAttempt,
  })

  app.get('/auth/session', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) {
      if (request.cookies[cookieName])
        reply.clearCookie(cookieName, cookieOptions)
      return failure(request, reply, 401, 'AUTH-06')
    }
    return { user }
  })

  app.post('/auth/logout', { bodyLimit: 4096 }, async (request, reply) => {
    const token = request.cookies[cookieName]
    if (token)
      await pool.query('DELETE FROM sessions WHERE token_hash = $1', [
        hash(token),
      ])
    return reply.clearCookie(cookieName, cookieOptions).code(204).send()
  })
}
