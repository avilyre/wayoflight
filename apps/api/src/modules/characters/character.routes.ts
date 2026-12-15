import {
  inventoryErrors,
  InventoryError,
} from '../inventory/inventory-engine.js'
import { randomInt } from 'node:crypto'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import {
  isCharacterName,
  createCharacter,
  currentCharacter,
  initialAttributes,
  modelId,
  updateInventory,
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
  function failure(request: FastifyRequest, status: number, code: string) {
    request.log[status >= 500 ? 'error' : 'info'](
      { status, code },
      'Character request failed',
    )
    return { error: { code } }
  }

  app.setErrorHandler((error, request, reply) => {
    const status =
      error instanceof Error && 'statusCode' in error
        ? error.statusCode
        : undefined
    if (request.routeOptions.url?.includes('/inventory/')) {
      const code =
        typeof status === 'number' && status >= 400 && status < 500
          ? 'INV-01'
          : 'INV-09'
      if (code === 'INV-09')
        request.log.error({ err: error }, 'Inventory command failed')
      return reply
        .code(inventoryErrors[code])
        .send(failure(request, inventoryErrors[code], code))
    }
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

  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
  for (const action of ['equip', 'unequip', 'use', 'discard'] as const) {
    app.post(
      `/me/inventory/${action}`,
      { bodyLimit: 4096 },
      async (request, reply) => {
        const user = await sessionUser(request)
        if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
        const body = request.body as Record<string, unknown> | undefined
        if (!body || typeof body !== 'object' || Array.isArray(body))
          return reply.code(400).send(failure(request, 400, 'INV-01'))
        const { characterId, entryId, revision, quantity } = body
        const hasQuantity = Object.hasOwn(body, 'quantity')
        const acceptsQuantity = action === 'use' || action === 'discard'
        if (
          typeof characterId !== 'string' ||
          !uuid.test(characterId) ||
          typeof entryId !== 'string' ||
          !uuid.test(entryId) ||
          typeof revision !== 'number' ||
          !Number.isSafeInteger(revision) ||
          revision < 0 ||
          Object.keys(body).length !== (hasQuantity ? 4 : 3) ||
          (hasQuantity && (!acceptsQuantity || typeof quantity !== 'number')) ||
          (action === 'discard' && !hasQuantity)
        )
          return reply.code(400).send(failure(request, 400, 'INV-01'))

        try {
          return {
            character: await updateInventory(pool, user.id, action, {
              characterId,
              entryId,
              revision,
              quantity: typeof quantity === 'number' ? quantity : undefined,
            }),
          }
        } catch (error) {
          if (!(error instanceof InventoryError)) throw error
          const status = inventoryErrors[error.code]
          return reply.code(status).send(failure(request, status, error.code))
        }
      },
    )
  }

  app.get('/creation', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    const current = await currentCharacter(pool, user.id)
    return {
      modelId,
      initialAttributes,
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
    { bodyLimit: 4096, prefixTrailingSlash: 'no-slash' },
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
            /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(
              body.replaceCharacterId,
            ))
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
