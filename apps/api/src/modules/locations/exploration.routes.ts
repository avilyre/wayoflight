import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { characterRequestFailure as failure } from '../character-request-failure.js'
import { commandBodyLimitBytes, uuidPattern } from '../request-validation.js'
import {
  executeExploration,
  ExplorationError,
  explorationErrors,
  readExploration,
  type ExplorationCommand,
} from './exploration-command.js'

interface Options {
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}

const route = '/me/exploration'

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function parseCommand(
  action: ExplorationCommand['action'],
  input: unknown,
): ExplorationCommand | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const body = input as Record<string, unknown>
  const { characterId, revision, locationId, areaId, connectionId } = body
  if (
    typeof characterId !== 'string' ||
    !uuidPattern.test(characterId) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    !nonEmptyString(locationId)
  )
    return null

  const fields = Object.keys(body).length
  if (action === 'enter' && fields === 3)
    return { action, characterId, revision, locationId }
  if (!nonEmptyString(areaId)) return null
  if (action === 'exit' && fields === 4)
    return { action, characterId, revision, locationId, areaId }
  if (action === 'move' && fields === 5 && nonEmptyString(connectionId))
    return { action, characterId, revision, locationId, areaId, connectionId }
  return null
}

export const explorationRoutes: FastifyPluginAsync<Options> = async (
  app,
  { pool, sessionUser },
) => {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ExplorationError) {
      const status = explorationErrors[error.code]
      return reply.code(status).send(failure(request, status, error.code))
    }
    const statusCode =
      error instanceof Error && 'statusCode' in error
        ? error.statusCode
        : undefined
    if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500)
      return reply.code(statusCode).send(failure(request, statusCode, 'EXP-01'))
    request.log.error({ err: error }, 'Exploration request failed')
    return reply.code(500).send(failure(request, 500, 'EXP-05'))
  })

  app.get(route, async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    return readExploration(pool, user.id)
  })

  for (const action of ['enter', 'move', 'exit'] as const) {
    app.post(
      `${route}/${action}`,
      { bodyLimit: commandBodyLimitBytes },
      async (request, reply) => {
        const user = await sessionUser(request)
        if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
        const command = parseCommand(action, request.body)
        if (!command) throw new ExplorationError('EXP-01')
        return executeExploration(pool, user.id, command)
      },
    )
  }
}
