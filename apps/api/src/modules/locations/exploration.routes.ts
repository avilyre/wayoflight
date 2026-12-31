import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { characterRequestFailure as failure } from '../character-request-failure.js'
import { characterTransaction } from '../characters/character-transaction.js'
import { activeCombat } from '../combat/combat-store.js'
import {
  InventoryError,
  inventoryErrors,
} from '../inventory/inventory-engine.js'
import { outdoorLocations } from './location-catalog.js'
import {
  activeGathering,
  readPosition,
  savePosition,
} from './exploration-store.js'

interface Options {
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}

const route = '/me/exploration'
const explorationErrors = {
  'EXP-01': 400,
  'EXP-02': 409,
  'EXP-03': 403,
  'EXP-04': 409,
} as const

class ExplorationError extends Error {
  constructor(readonly code: keyof typeof explorationErrors) {
    super(code)
  }
}

export const explorationRoutes: FastifyPluginAsync<Options> = async (
  app,
  { pool, sessionUser },
) => {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ExplorationError || error instanceof InventoryError) {
      const status =
        error instanceof ExplorationError
          ? explorationErrors[error.code]
          : inventoryErrors[error.code]
      return reply.code(status).send(failure(request, status, error.code))
    }
    request.log.error({ err: error }, 'Exploration request failed')
    return reply.code(500).send(failure(request, 500, 'EXP-05'))
  })
  app.get(route, async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    return characterTransaction(pool, user.id, async (client, character) => ({
      ...(await readPosition(client, character.id)),
      gathering: await activeGathering(client, character.id),
    }))
  })
  for (const action of ['enter', 'move', 'exit'] as const) {
    app.post(route + '/' + action, async (request, reply) => {
      const user = await sessionUser(request)
      if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
      const body = request.body as Record<string, unknown> | undefined
      if (
        !body ||
        typeof body.characterId !== 'string' ||
        !Number.isSafeInteger(body.revision) ||
        typeof body.locationId !== 'string' ||
        (action !== 'enter' && typeof body.areaId !== 'string') ||
        (action === 'move' && typeof body.connectionId !== 'string')
      )
        throw new ExplorationError('EXP-01')

      return characterTransaction(pool, user.id, async (client, character) => {
        const position = await readPosition(client, character.id)
        if (
          body.characterId !== character.id ||
          body.revision !== position.revision ||
          (action === 'enter'
            ? position.locationId !== null
            : body.locationId !== position.locationId ||
              body.areaId !== position.areaId)
        )
          throw new ExplorationError('EXP-02')
        const location = outdoorLocations.find(
          ({ id }) => id === body.locationId,
        )
        if (!location || character.level < location.requiredLevel)
          throw new ExplorationError('EXP-03')
        if (
          (await activeCombat(client, character.id)) ||
          (await activeGathering(client, character.id))
        )
          throw new ExplorationError('EXP-04')

        const revision = position.revision + 1
        if (action === 'enter')
          return savePosition(
            client,
            character.id,
            revision,
            location.id,
            location.entryAreaId,
          )
        if (action === 'exit' && position.areaId === location.entryAreaId)
          return savePosition(client, character.id, revision, null, null)
        if (action === 'move') {
          const area = location.areas.find(({ id }) => id === position.areaId)
          const connection = area?.connections.find(
            ({ id }) => id === body.connectionId,
          )
          if (connection)
            return savePosition(
              client,
              character.id,
              revision,
              location.id,
              connection.targetAreaId,
            )
        }
        throw new ExplorationError('EXP-03')
      })
    })
  }
}
