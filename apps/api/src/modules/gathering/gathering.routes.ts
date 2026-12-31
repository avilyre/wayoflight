import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { characterRequestFailure } from '../character-request-failure.js'
import {
  InventoryError,
  inventoryErrors,
} from '../inventory/inventory-engine.js'
import { commandBodyLimitBytes, uuidPattern } from '../request-validation.js'
import {
  executeGathering,
  GatheringError,
  gatheringErrors,
} from './gathering-command.js'

function parseCommand(action: 'start' | 'collect' | 'stop', input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const body = input as Record<string, unknown>
  const size = Object.keys(body).length
  if (action === 'start') {
    const {
      characterId,
      revision,
      locationId,
      areaId,
      explorationRevision,
      resourceId,
      quantity,
    } = body
    if (
      size !== 7 ||
      typeof areaId !== 'string' ||
      typeof explorationRevision !== 'number' ||
      !Number.isSafeInteger(explorationRevision) ||
      explorationRevision < 0 ||
      typeof characterId !== 'string' ||
      !uuidPattern.test(characterId) ||
      typeof revision !== 'number' ||
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      typeof locationId !== 'string' ||
      typeof resourceId !== 'string'
    )
      return null
    if (!validUnit(quantity)) throw new InventoryError('INV-01')
    return {
      action,
      characterId,
      revision,
      locationId,
      areaId,
      explorationRevision,
      resourceId,
      quantity,
    }
  }
  const { gatheringId, sequence } = body
  if (typeof gatheringId !== 'string' || !uuidPattern.test(gatheringId))
    return null
  if (action === 'stop') return size === 1 ? { action, gatheringId } : null
  return size === 2 && validUnit(sequence)
    ? { action, gatheringId, sequence }
    : null
}

function validUnit(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 10
  )
}

export const gatheringRoutes: FastifyPluginAsync<{
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}> = async (app, { pool, sessionUser }) => {
  app.setErrorHandler((error, request, reply) => {
    const invalid =
      error instanceof Error &&
      'statusCode' in error &&
      typeof error.statusCode === 'number' &&
      error.statusCode < 500
    if (!invalid) request.log.error({ err: error }, 'Gathering command failed')
    const status = invalid ? 400 : 500
    return reply
      .code(status)
      .send(
        characterRequestFailure(request, status, invalid ? 'GAT-01' : 'GAT-08'),
      )
  })

  for (const action of ['start', 'collect', 'stop'] as const) {
    app.post(
      `/me/gathering/${action}`,
      { bodyLimit: commandBodyLimitBytes },
      async (request, reply) => {
        const user = await sessionUser(request)
        if (!user)
          return reply
            .code(401)
            .send(characterRequestFailure(request, 401, 'AUTH-06'))
        try {
          const command = parseCommand(action, request.body)
          if (!command) throw new GatheringError('GAT-01')
          return await executeGathering(pool, user.id, command)
        } catch (error) {
          if (error instanceof InventoryError) {
            const status = inventoryErrors[error.code]
            return reply
              .code(status)
              .send(characterRequestFailure(request, status, error.code))
          }
          if (!(error instanceof GatheringError)) throw error
          const status = gatheringErrors[error.code]
          return reply.code(status).send({
            ...characterRequestFailure(request, status, error.code),
            ...(error.remainingMs === undefined
              ? {}
              : { remainingMs: error.remainingMs }),
          })
        }
      },
    )
  }
}
