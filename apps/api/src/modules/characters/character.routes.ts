import { explorationRoutes } from '../locations/exploration.routes.js'
import { achievementRoutes } from '../achievements/achievement.routes.js'
import { rewardRoutes } from '../rewards/reward.routes.js'
import { combatRoutes } from '../combat/combat.routes.js'
import { characterRequestFailure as failure } from '../character-request-failure.js'
import { randomInt } from 'node:crypto'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { gatheringRoutes } from '../gathering/gathering.routes.js'
import { craftingRoutes } from '../crafting/crafting.routes.js'
import { mailRoutes } from '../mail/mail.routes.js'
import { marketRoutes } from '../market/market.routes.js'
import { inventoryRoutes } from '../inventory/inventory.routes.js'
import { commandBodyLimitBytes, uuidPattern } from '../request-validation.js'
import {
  isCharacterName,
  createCharacter,
  currentCharacter,
  modelId,
} from './character-store.js'

interface CharacterOptions {
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
  consumeAttempt: (scope: string, limit: number) => Promise<boolean>
}

const prefixes = [
  'Ael',
  'Al',
  'Ar',
  'Bel',
  'Cael',
  'Dael',
  'Dar',
  'El',
  'Eld',
  'Fen',
  'Gael',
  'Kael',
  'Lor',
  'Mal',
  'Nor',
  'Or',
  'Ren',
  'Tal',
  'Tar',
  'Val',
]
const endings = [
  'an',
  'ar',
  'den',
  'dor',
  'en',
  'ian',
  'in',
  'ion',
  'or',
  'ren',
  'rin',
  'ron',
  'ven',
  'vin',
  'wyn',
]
const names = prefixes.flatMap((prefix) =>
  endings.map((ending) => prefix + ending),
)

export const characterRoutes: FastifyPluginAsync<CharacterOptions> = async (
  app,
  { pool, sessionUser, consumeAttempt },
) => {
  app.setErrorHandler((error, request, reply) => {
    const status =
      error instanceof Error && 'statusCode' in error
        ? error.statusCode
        : undefined
    if (typeof status === 'number' && status >= 400 && status < 500)
      return reply.code(status).send(failure(request, status, 'CHAR-09'))
    const code =
      request.method === 'POST'
        ? 'CHAR-06'
        : request.routeOptions.url?.endsWith('/random-name')
          ? 'CHAR-07'
          : 'CHAR-05'
    const responseStatus = code === 'CHAR-07' ? 503 : 500
    return reply
      .code(responseStatus)
      .send(failure(request, responseStatus, code))
  })

  app.get('/me', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    return { character: await currentCharacter(pool, user.id) }
  })

  await app.register(achievementRoutes, { pool, sessionUser })
  await app.register(inventoryRoutes, { pool, sessionUser })
  await app.register(gatheringRoutes, { pool, sessionUser })
  await app.register(explorationRoutes, { pool, sessionUser })
  await app.register(craftingRoutes, { pool, sessionUser })
  await app.register(mailRoutes, { pool, sessionUser })
  await app.register(marketRoutes, { pool, sessionUser })
  await app.register(combatRoutes, { pool, sessionUser })
  await app.register(rewardRoutes, { pool, sessionUser })

  app.get('/creation', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    const current = await currentCharacter(pool, user.id)
    return {
      modelId,
      currentCharacterId: current?.id ?? null,
    }
  })

  app.get<{ Querystring: { exclude?: string } }>(
    '/random-name',
    async (request, reply) => {
      const user = await sessionUser(request)
      if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
      if (!(await consumeAttempt(`character-name:${user.id}`, 60))) {
        return reply
          .header('retry-after', 600)
          .code(429)
          .send(failure(request, 429, 'CHAR-08'))
      }
      const exclude = request.query.exclude
      const candidates = new Set<string>()
      for (let index = 0; index < 24; index++)
        candidates.add(names[randomInt(names.length)]!)
      const result = await pool.query<{ name: string }>(
        `SELECT candidate AS name FROM unnest($1::text[]) WITH ORDINALITY AS options(candidate, position)
       WHERE lower(candidate COLLATE "C") <> lower($2::text COLLATE "C")
       AND NOT EXISTS (SELECT 1 FROM characters WHERE lower(name COLLATE "C") = lower(candidate COLLATE "C"))
       ORDER BY position LIMIT 1`,
        [[...candidates], typeof exclude === 'string' ? exclude : ''],
      )
      return (
        result.rows[0] ?? reply.code(503).send(failure(request, 503, 'CHAR-07'))
      )
    },
  )

  app.post(
    '/',
    { bodyLimit: commandBodyLimitBytes, prefixTrailingSlash: 'no-slash' },
    async (request, reply) => {
      const user = await sessionUser(request)
      if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
      const body = request.body as Record<string, unknown> | undefined
      if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body) ||
        Object.keys(body).length !== 3 ||
        !(
          body.replaceCharacterId === null ||
          (typeof body.replaceCharacterId === 'string' &&
            uuidPattern.test(body.replaceCharacterId))
        )
      )
        return reply.code(400).send(failure(request, 400, 'CHAR-09'))
      if (!isCharacterName(body.name))
        return reply.code(400).send(failure(request, 400, 'CHAR-01'))
      if (body.modelId !== modelId)
        return reply.code(400).send(failure(request, 400, 'CHAR-03'))
      const result = await createCharacter(
        pool,
        user.id,
        body.name,
        body.replaceCharacterId,
      )
      if (result.outcome === 'name')
        return reply.code(409).send(failure(request, 409, 'CHAR-02'))
      if (result.outcome === 'stale')
        return reply.code(409).send(failure(request, 409, 'CHAR-04'))
      return reply.code(201).send({ character: result.character })
    },
  )
}
