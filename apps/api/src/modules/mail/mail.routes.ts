import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { characterRequestFailure as failure } from '../character-request-failure.js'
import { readCharacter } from '../characters/character-store.js'
import {
  InventoryError,
  inventoryErrors,
} from '../inventory/inventory-engine.js'
import {
  commandBodyLimitBytes,
  isRecord,
  uuidPattern,
} from '../request-validation.js'
import {
  executeClaimMail,
  executeMarkMailRead,
  type ClaimMailCommand,
  type MarkMailReadCommand,
} from './mail-command.js'
import { MailError, mailErrors } from './mail-engine.js'
import { presentMail } from './mail-presenter.js'
import {
  deleteExpiredMail,
  readActiveMail,
  readCityStatusForUser,
} from './mail-store.js'

const cleanupIntervalMs = 6 * 60 * 60 * 1000

function parseMailId(id: unknown): string {
  if (typeof id !== 'string' || !uuidPattern.test(id))
    throw new MailError('MAIL-01')
  return id
}

function parseReadCommand(
  mailId: unknown,
  input: unknown,
): MarkMailReadCommand {
  const id = parseMailId(mailId)
  if (!isRecord(input) || Object.keys(input).length !== 1)
    throw new MailError('MAIL-01')
  const { characterId } = input
  if (typeof characterId !== 'string' || !uuidPattern.test(characterId))
    throw new MailError('MAIL-01')
  return { characterId, mailId: id }
}

function parseClaimCommand(mailId: unknown, input: unknown): ClaimMailCommand {
  const id = parseMailId(mailId)
  if (!isRecord(input) || Object.keys(input).length !== 2)
    throw new MailError('MAIL-01')
  const { characterId, revision } = input
  if (
    typeof characterId !== 'string' ||
    !uuidPattern.test(characterId) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    throw new MailError('MAIL-01')
  return { characterId, revision, mailId: id }
}

export const mailRoutes: FastifyPluginAsync<{
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}> = async (app, { pool, sessionUser }) => {
  const cleanupTimer = setInterval(() => {
    void deleteExpiredMail(pool).catch((error) => {
      app.log.error({ err: error }, 'Periodic expired mail cleanup failed')
    })
  }, cleanupIntervalMs)
  cleanupTimer.unref()

  app.addHook('onClose', async () => {
    clearInterval(cleanupTimer)
  })

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof InventoryError)
      return reply
        .code(inventoryErrors[error.code])
        .send(failure(request, inventoryErrors[error.code], error.code))
    const code =
      error instanceof MailError
        ? error.code
        : error instanceof Error &&
            'statusCode' in error &&
            typeof error.statusCode === 'number' &&
            error.statusCode < 500
          ? 'MAIL-01'
          : 'MAIL-05'
    const status =
      error instanceof MailError
        ? mailErrors[error.code]
        : error instanceof Error &&
            'statusCode' in error &&
            typeof error.statusCode === 'number' &&
            error.statusCode < 500
          ? error.statusCode
          : mailErrors[code]
    if (status === 500) request.log.error({ err: error }, 'Mail request failed')
    return reply.code(status).send(failure(request, status, code))
  })

  app.get('/me/city-status', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    const status = await readCityStatusForUser(pool, user.id)
    if (!status) throw new InventoryError('INV-03')
    return { mail: status.mail }
  })

  app.get('/me/mail', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    const character = await readCharacter(pool, user.id)
    if (!character) throw new InventoryError('INV-03')
    const rows = await readActiveMail(pool, character.id)
    const mails = rows.map(presentMail)
    return {
      characterId: character.id,
      mails,
      cityStatus: {
        mail: {
          hasUnread: mails.some((mail) => !mail.read),
        },
      },
    }
  })

  app.post<{ Params: { id: string } }>(
    '/me/mail/:id/read',
    { bodyLimit: commandBodyLimitBytes },
    async (request, reply) => {
      const user = await sessionUser(request)
      if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
      return executeMarkMailRead(
        pool,
        user.id,
        parseReadCommand(request.params.id, request.body),
      )
    },
  )

  app.post<{ Params: { id: string } }>(
    '/me/mail/:id/claim',
    { bodyLimit: commandBodyLimitBytes },
    async (request, reply) => {
      const user = await sessionUser(request)
      if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
      return executeClaimMail(
        pool,
        user.id,
        parseClaimCommand(request.params.id, request.body),
      )
    },
  )
}
