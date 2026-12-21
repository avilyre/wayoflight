import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { characterRequestFailure as failure } from '../character-request-failure.js'
import { commandBodyLimitBytes, uuidPattern } from '../request-validation.js'
import {
  executeAchievement,
  type AchievementCommand,
} from './achievement-command.js'
import { readAchievements } from './achievement-store.js'

function parseCommand(
  action: AchievementCommand['action'],
  input: unknown,
): AchievementCommand | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return
  const { characterId, revision, achievementId, achievementIds, slot } =
    input as Record<string, unknown>
  if (
    typeof characterId !== 'string' ||
    !uuidPattern.test(characterId) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    return
  const fields = Object.keys(input).length
  if (action === 'acknowledge') {
    if (
      fields === 3 &&
      Array.isArray(achievementIds) &&
      achievementIds.length > 0 &&
      achievementIds.every((id): id is string => typeof id === 'string') &&
      new Set(achievementIds).size === achievementIds.length
    )
      return { action, characterId, revision, achievementIds }
    return
  }
  if (typeof achievementId !== 'string' || !achievementId) return
  if (action === 'remove' && fields === 3)
    return { action, characterId, revision, achievementId }
  if (
    action === 'equip' &&
    fields === 4 &&
    (slot === 1 || slot === 2 || slot === 3)
  )
    return { action, characterId, revision, achievementId, slot }
}

export const achievementRoutes: FastifyPluginAsync<{
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}> = async (app, { pool, sessionUser }) => {
  app.setErrorHandler((error, request, reply) => {
    const status =
      error instanceof Error &&
      'statusCode' in error &&
      typeof error.statusCode === 'number' &&
      error.statusCode >= 400 &&
      error.statusCode < 500
        ? error.statusCode
        : 500
    if (status === 500)
      request.log.error({ err: error }, 'Achievement request failed')
    return reply
      .code(status)
      .send(failure(request, status, status === 500 ? 'ACH-04' : 'ACH-01'))
  })
  app.get('/me/achievements', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    const state = await readAchievements(pool, user.id)
    return state ?? reply.code(409).send(failure(request, 409, 'ACH-02'))
  })

  for (const action of ['equip', 'remove', 'acknowledge'] as const) {
    app.post(
      `/me/achievements/${action}`,
      { bodyLimit: commandBodyLimitBytes },
      async (request, reply) => {
        const user = await sessionUser(request)
        if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
        const command = parseCommand(action, request.body)
        if (!command)
          return reply.code(400).send(failure(request, 400, 'ACH-01'))
        const result = await executeAchievement(pool, user.id, command)
        if (!result || result === 'stale')
          return reply.code(409).send(failure(request, 409, 'ACH-02'))
        if (result === 'unavailable')
          return reply.code(404).send(failure(request, 404, 'ACH-03'))
        return result
      },
    )
  }
}
