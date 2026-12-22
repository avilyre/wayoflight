import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { characterRequestFailure as failure } from '../character-request-failure.js'
import {
  inventoryErrors,
  InventoryError,
} from '../inventory/inventory-engine.js'
import { commandBodyLimitBytes, uuidPattern } from '../request-validation.js'
import {
  combatErrors,
  CombatError,
  executeCombat,
  type CombatCommand,
} from './combat-command.js'

type Body = Record<string, unknown>
const id = (value: unknown): value is string =>
  typeof value === 'string' && uuidPattern.test(value)
const integer = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const key = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-z0-9_]{1,80}$/.test(value)

function parseCombat(kind: CombatCommand['kind'], body: Body): CombatCommand {
  const {
    pageId,
    battleId,
    characterId,
    revision,
    locationId,
    enemyId,
    action,
    entryId,
    quantity,
    skillId,
    family,
    level,
  } = body
  if (
    kind === 'mastery-seen' &&
    id(characterId) &&
    (family === 'sword' || family === 'bow') &&
    integer(level) &&
    level >= 1 &&
    level <= 10 &&
    Object.keys(body).length === 3
  )
    return { kind, characterId, family, level }
  if (id(pageId)) {
    if (kind === 'enter' && Object.keys(body).length === 1)
      return { kind, pageId }
    if (id(battleId)) {
      if (
        (kind === 'abort' || kind === 'sync') &&
        Object.keys(body).length === 2
      )
        return { kind, pageId, battleId }
      if (
        kind === 'start' &&
        id(characterId) &&
        integer(revision) &&
        key(locationId) &&
        key(enemyId) &&
        Object.keys(body).length === 6
      )
        return {
          kind,
          pageId,
          battleId,
          characterId,
          revision,
          locationId,
          enemyId,
        }
      if (kind === 'action' && integer(revision)) {
        if (
          action === 'skill' &&
          key(skillId) &&
          Object.keys(body).length === 5
        )
          return { kind, pageId, battleId, revision, action, skillId }
        if (
          (action === 'attack' || action === 'flee') &&
          Object.keys(body).length === 4
        )
          return { kind, pageId, battleId, revision, action }
        if (
          action === 'use' &&
          id(entryId) &&
          integer(quantity) &&
          quantity > 0 &&
          Object.keys(body).length === 6
        )
          return { kind, pageId, battleId, revision, action, entryId, quantity }
      }
    }
  }
  throw new CombatError('COM-01')
}

interface Options {
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}

export const combatRoutes: FastifyPluginAsync<Options> = async (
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
      error instanceof CombatError
        ? ([combatErrors[error.code], error.code] as const)
        : error instanceof InventoryError
          ? ([inventoryErrors[error.code], error.code] as const)
          : malformed
            ? ([statusCode, 'COM-01'] as const)
            : ([500, 'COM-06'] as const)
    if (status >= 500) request.log.error({ err: error }, 'Game command failed')
    return reply.code(status).send(failure(request, status, code))
  })

  for (const kind of [
    'enter',
    'start',
    'sync',
    'action',
    'abort',
    'mastery-seen',
  ] as const) {
    app.post(
      `/me/combat/${kind}`,
      { bodyLimit: commandBodyLimitBytes },
      async (request, reply) => {
        const user = await sessionUser(request)
        if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
        return executeCombat(
          pool,
          user.id,
          parseCombat(kind, asBody(request.body)),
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
