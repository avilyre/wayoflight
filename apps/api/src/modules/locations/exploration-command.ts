import type { Pool } from 'pg'
import { characterTransaction } from '../characters/character-transaction.js'
import { activeCombat } from '../combat/combat-store.js'
import { InventoryError } from '../inventory/inventory-engine.js'
import {
  activeGathering,
  readPosition,
  savePosition,
  type ExplorationPosition,
} from './exploration-store.js'
import { outdoorLocations } from './location-catalog.js'

export const explorationErrors = {
  'EXP-01': 400,
  'EXP-02': 409,
  'EXP-03': 403,
  'EXP-04': 409,
} as const

export class ExplorationError extends Error {
  constructor(readonly code: keyof typeof explorationErrors) {
    super(code)
  }
}

export type ExplorationCommand =
  | {
      action: 'enter'
      characterId: string
      revision: number
      locationId: string
    }
  | {
      action: 'exit'
      characterId: string
      revision: number
      locationId: string
      areaId: string
    }
  | {
      action: 'move'
      characterId: string
      revision: number
      locationId: string
      areaId: string
      connectionId: string
    }

async function runForCharacter<T>(
  pool: Pool,
  userId: string,
  operation: Parameters<typeof characterTransaction<T>>[2],
): Promise<T> {
  try {
    return await characterTransaction(pool, userId, operation)
  } catch (error) {
    if (error instanceof InventoryError && error.code === 'INV-03')
      throw new ExplorationError('EXP-02')
    throw error
  }
}

export function readExploration(pool: Pool, userId: string) {
  return runForCharacter(pool, userId, async (client, character) => ({
    ...(await readPosition(client, character.id)),
    gathering: await activeGathering(client, character.id),
  }))
}

export function executeExploration(
  pool: Pool,
  userId: string,
  command: ExplorationCommand,
): Promise<ExplorationPosition> {
  return runForCharacter(pool, userId, async (client, character) => {
    const position = await readPosition(client, character.id)
    if (
      command.characterId !== character.id ||
      command.revision !== position.revision ||
      (command.action === 'enter'
        ? position.locationId !== null
        : command.locationId !== position.locationId ||
          command.areaId !== position.areaId)
    )
      throw new ExplorationError('EXP-02')

    const location = outdoorLocations.find(
      ({ id }) => id === command.locationId,
    )
    if (!location || character.level < location.requiredLevel)
      throw new ExplorationError('EXP-03')
    if (
      (await activeCombat(client, character.id)) ||
      (await activeGathering(client, character.id))
    )
      throw new ExplorationError('EXP-04')

    const revision = position.revision + 1
    if (command.action === 'enter')
      return savePosition(
        client,
        character.id,
        revision,
        location.id,
        location.entryAreaId,
      )
    if (command.action === 'exit' && position.areaId === location.entryAreaId)
      return savePosition(client, character.id, revision, null, null)
    if (command.action === 'move') {
      const area = location.areas.find(({ id }) => id === position.areaId)
      const connection = area?.connections.find(
        ({ id }) => id === command.connectionId,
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
}
