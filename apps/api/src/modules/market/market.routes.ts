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
import {
  executeBuyListing,
  executeCreateListing,
  executeRemoveListing,
  type BuyListingCommand,
  type CreateListingCommand,
  type RemoveListingCommand,
} from './market-command.js'
import {
  MarketError,
  marketErrors,
  validateUnitPrice,
} from './market-engine.js'
import { presentMarketListings, presentMyStore } from './market-presenter.js'
import { readAllListings, readSellerListings } from './market-store.js'

function isRecord(input: unknown): input is Record<string, unknown> {
  return Boolean(input && typeof input === 'object' && !Array.isArray(input))
}

function parseCreateCommand(input: unknown): CreateListingCommand {
  if (!isRecord(input) || Object.keys(input).length !== 5)
    throw new MarketError('MKT-01')
  const { characterId, revision, entryId, quantity, unitPrice } = input
  if (
    typeof characterId !== 'string' ||
    !uuidPattern.test(characterId) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    typeof entryId !== 'string' ||
    !uuidPattern.test(entryId) ||
    typeof quantity !== 'number' ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > maxPostgresInteger
  )
    throw new MarketError('MKT-01')
  return {
    characterId,
    revision,
    entryId,
    quantity,
    unitPrice: validateUnitPrice(unitPrice),
  }
}

function parseListingId(id: unknown): string {
  if (typeof id !== 'string' || !uuidPattern.test(id))
    throw new MarketError('MKT-01')
  return id
}

function parseRemoveCommand(
  listingId: unknown,
  input: unknown,
): RemoveListingCommand {
  const id = parseListingId(listingId)
  if (!isRecord(input) || Object.keys(input).length !== 2)
    throw new MarketError('MKT-01')
  const { characterId, revision } = input
  if (
    typeof characterId !== 'string' ||
    !uuidPattern.test(characterId) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0
  )
    throw new MarketError('MKT-01')
  return { characterId, revision, listingId: id }
}

function parseBuyCommand(
  listingId: unknown,
  input: unknown,
): BuyListingCommand {
  const id = parseListingId(listingId)
  if (!isRecord(input) || Object.keys(input).length !== 3)
    throw new MarketError('MKT-01')
  const { characterId, revision, quantity } = input
  if (
    typeof characterId !== 'string' ||
    !uuidPattern.test(characterId) ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    typeof quantity !== 'number' ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > maxPostgresInteger
  )
    throw new MarketError('MKT-01')
  return { characterId, revision, listingId: id, quantity }
}

export const marketRoutes: FastifyPluginAsync<{
  pool: Pool
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}> = async (app, { pool, sessionUser }) => {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof InventoryError)
      return reply
        .code(inventoryErrors[error.code])
        .send(failure(request, inventoryErrors[error.code], error.code))
    const code =
      error instanceof MarketError
        ? error.code
        : error instanceof Error &&
            'statusCode' in error &&
            typeof error.statusCode === 'number' &&
            error.statusCode < 500
          ? 'MKT-01'
          : 'MKT-11'
    const status =
      error instanceof MarketError
        ? marketErrors[error.code]
        : error instanceof Error &&
            'statusCode' in error &&
            typeof error.statusCode === 'number' &&
            error.statusCode < 500
          ? error.statusCode
          : marketErrors[code]
    if (status === 500)
      request.log.error({ err: error }, 'Market request failed')
    return reply.code(status).send(failure(request, status, code))
  })

  app.get('/me/market', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    const character = await readCharacter(pool, user.id)
    if (!character) throw new InventoryError('INV-03')
    const listings = await readAllListings(pool)
    return presentMarketListings(character, listings)
  })

  app.get('/me/market/store', async (request, reply) => {
    const user = await sessionUser(request)
    if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
    const character = await readCharacter(pool, user.id)
    if (!character) throw new InventoryError('INV-03')
    const listings = await readSellerListings(pool, character.id)
    return presentMyStore(character, listings)
  })

  app.post(
    '/me/market/listings',
    { bodyLimit: commandBodyLimitBytes },
    async (request, reply) => {
      const user = await sessionUser(request)
      if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
      const result = await executeCreateListing(
        pool,
        user.id,
        parseCreateCommand(request.body),
      )
      return reply.code(201).send(result)
    },
  )

  app.post<{ Params: { listingId: string } }>(
    '/me/market/listings/:listingId/remove',
    { bodyLimit: commandBodyLimitBytes },
    async (request, reply) => {
      const user = await sessionUser(request)
      if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
      return executeRemoveListing(
        pool,
        user.id,
        parseRemoveCommand(request.params.listingId, request.body),
      )
    },
  )

  app.post<{ Params: { listingId: string } }>(
    '/me/market/listings/:listingId/buy',
    { bodyLimit: commandBodyLimitBytes },
    async (request, reply) => {
      const user = await sessionUser(request)
      if (!user) return reply.code(401).send(failure(request, 401, 'AUTH-06'))
      return executeBuyListing(
        pool,
        user.id,
        parseBuyCommand(request.params.listingId, request.body),
      )
    },
  )
}
