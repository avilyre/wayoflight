import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { characterRequestFailure as failure } from '../character-request-failure.js'
import { readCharacter } from '../characters/character-store.js'
import {
  InventoryError,
  inventoryErrors,
  maxPostgresInteger,
} from '../inventory/inventory-engine.js'
import { commandBodyLimitBytes, uuidPattern } from '../request-validation.js'
import { executeCraft, type CraftCommand } from './crafting-command.js'
import { CraftingError, craftingErrors } from './crafting-engine.js'
import { presentCraftingCatalog } from './crafting-presenter.js'

function parseCommand(input: unknown): CraftCommand {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length !== 4
  )
    throw new CraftingError('CRF-01')
  const { characterId, revision, recipeId, quantity } = input as Record<
    string,
    unknown
  >
  if (
    typeof characterId !== 'string' ||
    !uuidPattern.test(characterId) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    typeof recipeId !== 'string' ||
    !recipeId.trim() ||
    typeof quantity !== 'number' ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > maxPostgresInteger
  )
    throw new CraftingError('CRF-01')
  return { characterId, revision, recipeId, quantity }
}

export const craftingRoutes: FastifyPluginAsync<{
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}> = async (app, { pool, sessionUser }) => {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof InventoryError)
      return reply
        .code(inventoryErrors[error.code])
        .send(failure(request, inventoryErrors[error.code], error.code))
    const code =
      error instanceof CraftingError
        ? error.code
        : error instanceof Error &&
            'statusCode' in error &&
            typeof error.statusCode === 'number' &&
            error.statusCode < 500
          ? 'CRF-01'
          : 'CRF-05'
    const status = craftingErrors[code]
    if (status === 500)
      request.log.error({ err: error }, 'Crafting request failed')
    return reply.code(status).send(failure(request, status, code))
  })

  app.get('/me/crafting', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    const character = await readCharacter(pool, user.id)
    if (!character) throw new InventoryError('INV-03')
    return presentCraftingCatalog(character)
  })

  app.post(
    '/me/crafting',
    { bodyLimit: commandBodyLimitBytes },
    async (request, reply) => {
      const user = await sessionUser(request)
      if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
      return executeCraft(pool, user.id, parseCommand(request.body))
    },
  )
}
