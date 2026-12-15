import { characterRequestFailure as failure } from '../character-request-failure.js'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { Pool } from 'pg'
import { commandBodyLimitBytes } from '../request-validation.js'
import { updateInventory } from './inventory-command.js'
import { inventoryErrors, InventoryError } from './inventory-engine.js'
import { parseInventoryCommand } from './inventory-request.js'

interface InventoryOptions {
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}

export const inventoryRoutes: FastifyPluginAsync<InventoryOptions> = async (
  app,
  { pool, sessionUser },
) => {
  app.setErrorHandler((error, request, reply) => {
    const status =
      error instanceof Error && 'statusCode' in error
        ? error.statusCode
        : undefined
    const code =
      typeof status === 'number' && status >= 400 && status < 500
        ? 'INV-01'
        : 'INV-09'
    if (code === 'INV-09')
      request.log.error({ err: error }, 'Inventory command failed')
    return reply
      .code(inventoryErrors[code])
      .send(failure(request, inventoryErrors[code], code))
  })

  for (const action of ['equip', 'unequip', 'use', 'discard'] as const) {
    app.post(
      `/me/inventory/${action}`,
      { bodyLimit: commandBodyLimitBytes },
      async (request, reply) => {
        const user = await sessionUser(request)
        if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
        const command = parseInventoryCommand(action, request.body)
        if (!command)
          return reply.code(400).send(failure(request, 400, 'INV-01'))

        try {
          return {
            character: await updateInventory(pool, user.id, action, command),
          }
        } catch (error) {
          if (!(error instanceof InventoryError)) throw error
          const status = inventoryErrors[error.code]
          return reply.code(status).send(failure(request, status, error.code))
        }
      },
    )
  }
}
