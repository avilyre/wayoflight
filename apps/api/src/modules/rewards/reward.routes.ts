import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { characterRequestFailure as failure } from '../character-request-failure.js'
import {
  inventoryErrors,
  InventoryError,
} from '../inventory/inventory-engine.js'
import { commandBodyLimitBytes, uuidPattern } from '../request-validation.js'
import {
  executeReward,
  rewardErrors,
  RewardError,
  type RewardCommand,
} from './reward-command.js'

type Body = Record<string, unknown>
const id = (value: unknown): value is string =>
  typeof value === 'string' && uuidPattern.test(value)
const integer = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
function parseReward(
  kind: Exclude<RewardCommand['kind'], 'read'>,
  body: Body,
): RewardCommand {
  const { rewardId, lineId, abandon, characterId, revision, entryId } = body
  if (id(rewardId)) {
    if (kind === 'claim' && id(lineId) && Object.keys(body).length === 2)
      return { kind, rewardId, lineId }
    if (
      kind === 'close' &&
      typeof abandon === 'boolean' &&
      Object.keys(body).length === 2
    )
      return { kind, rewardId, abandon }
    if (
      kind === 'open' &&
      id(characterId) &&
      integer(revision) &&
      id(entryId) &&
      Object.keys(body).length === 4
    )
      return { kind, rewardId, characterId, revision, entryId }
  }
  throw new RewardError('REW-01')
}

interface Options {
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}

export const rewardRoutes: FastifyPluginAsync<Options> = async (
  app,
  { pool, sessionUser },
) => {
  app.setErrorHandler((error, request, reply) => {
    const statusCode =
      error instanceof Error && 'statusCode' in error
        ? error.statusCode
        : undefined
    const malformed = typeof statusCode === 'number' && statusCode < 500
    const [status, code] =
      error instanceof RewardError
        ? ([rewardErrors[error.code], error.code] as const)
        : error instanceof InventoryError
          ? ([inventoryErrors[error.code], error.code] as const)
          : malformed
            ? ([statusCode, 'REW-01'] as const)
            : ([500, 'REW-04'] as const)
    if (status >= 500) request.log.error({ err: error }, 'Game command failed')
    return reply.code(status).send(failure(request, status, code))
  })

  app.get('/me/rewards', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    return executeReward(pool, user.id, { kind: 'read' })
  })
  for (const [path, kind] of [
    ['rewards/claim', 'claim'],
    ['rewards/close', 'close'],
    ['inventory/open', 'open'],
  ] as const) {
    app.post(
      `/me/${path}`,
      { bodyLimit: commandBodyLimitBytes },
      async (request, reply) => {
        const user = await sessionUser(request)
        if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
        return executeReward(
          pool,
          user.id,
          parseReward(kind, asBody(request.body)),
        )
      },
    )
  }
}

function asBody(value: unknown): Body {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Body)
    : {}
}
