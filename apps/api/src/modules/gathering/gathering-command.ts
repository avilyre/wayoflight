import {
  activeGathering,
  readPosition,
} from '../locations/exploration-store.js'
import { activeCombat } from '../combat/combat-store.js'
import { randomUUID } from 'node:crypto'
import type { Pool } from 'pg'
import {
  lockCharacterAccount,
  presentCharacter,
  readCharacter,
} from '../characters/character-store.js'
import {
  acquireInventoryItem,
  describeAcquisition,
} from '../inventory/inventory-acquisition.js'
import { addItem, InventoryError } from '../inventory/inventory-engine.js'
import { materials } from '../items/material-catalog.js'
import { outdoorLocations } from '../locations/location-catalog.js'

export const gatheringErrors = {
  'GAT-01': 400,
  'GAT-02': 404,
  'GAT-03': 404,
  'GAT-04': 403,
  'GAT-05': 409,
  'GAT-06': 409,
  'GAT-07': 409,
  'GAT-08': 500,
  'GAT-10': 409,
} as const

export class GatheringError extends Error {
  constructor(
    readonly code: keyof typeof gatheringErrors,
    readonly remainingMs?: number,
  ) {
    super(code)
  }
}

type Command =
  | {
      action: 'start'
      characterId: string
      revision: number
      locationId: string
      areaId: string
      explorationRevision: number
      resourceId: string
      quantity: number
    }
  | { action: 'collect'; gatheringId: string; sequence: number }
  | { action: 'stop'; gatheringId: string }

interface Gathering {
  id: string
  item_id: string
  target: number
  collected: number
  revision: number
  duration_ms: number
  ready_at: Date
  stopped: boolean
}

export async function executeGathering(
  pool: Pool,
  userId: string,
  command: Command,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await lockCharacterAccount(client, userId)
    const character = await readCharacter(client, userId)
    if (!character) throw new InventoryError('INV-03')
    if (command.action !== 'stop' && (await activeCombat(client, character.id)))
      throw new InventoryError('INV-13')

    const result = await (async () => {
      if (command.action === 'start') {
        if (
          character.id !== command.characterId ||
          character.inventoryRevision !== command.revision
        )
          throw new InventoryError('INV-03')
        const location = outdoorLocations.find(
          ({ id }) => id === command.locationId,
        )
        if (!location) throw new GatheringError('GAT-02')
        const position = await readPosition(client, character.id)
        if (
          position.locationId !== location.id ||
          position.areaId !== command.areaId ||
          position.revision !== command.explorationRevision ||
          (await activeGathering(client, character.id))
        )
          throw new GatheringError('GAT-10')
        const area = location.areas.find(({ id }) => id === position.areaId)
        const itemId = area?.resourcePoints.find(
          ({ resourceId }) => resourceId === command.resourceId,
        )?.resourceId
        if (!itemId) throw new GatheringError('GAT-03')
        if (character.level < location.requiredLevel)
          throw new GatheringError('GAT-04')
        const material = materials[itemId]
        if (!('gathering' in material)) throw new GatheringError('GAT-03')
        addItem(character.entries, itemId, command.quantity, randomUUID)
        const durationMs = material.gathering.effort * 1000
        const gatheringId = randomUUID()
        const {
          rows: [batch],
        } = await client.query<{ ready_at: Date }>(
          `INSERT INTO character_gathering (character_id, id, item_id, target, revision, duration_ms, ready_at, location_id, area_id)
           VALUES ($1, $2, $3, $4, $5, $6, clock_timestamp() + $6::integer * interval '1 millisecond', $7, $8)
           ON CONFLICT (character_id) DO UPDATE SET id = EXCLUDED.id, item_id = EXCLUDED.item_id,
             target = EXCLUDED.target, collected = 0, revision = EXCLUDED.revision,
             duration_ms = EXCLUDED.duration_ms, ready_at = EXCLUDED.ready_at, stopped = false,
             location_id = EXCLUDED.location_id, area_id = EXCLUDED.area_id
           RETURNING ready_at`,
          [
            character.id,
            gatheringId,
            itemId,
            command.quantity,
            command.revision,
            durationMs,
            location.id,
            command.areaId,
          ],
        )
        return {
          gatheringId,
          durationMs,
          readyAt: batch!.ready_at.toISOString(),
        }
      }

      const {
        rows: [gathering],
      } = await client.query<
        Gathering & { remaining_ms: number; expired: boolean }
      >(
        `SELECT *, greatest(0, ceil(extract(epoch FROM ready_at - clock_timestamp()) * 1000))::integer AS remaining_ms,
           ready_at + interval '60 seconds' <= clock_timestamp() AS expired
         FROM character_gathering WHERE character_id = $1 AND id = $2`,
        [character.id, command.gatheringId],
      )
      if (!gathering) throw new GatheringError('GAT-05')
      if (command.action === 'stop') {
        await client.query(
          'UPDATE character_gathering SET stopped = true WHERE character_id = $1',
          [character.id],
        )
        return {
          character: presentCharacter(character, character.entries),
          collected: gathering.collected,
          acquired:
            gathering.collected > 0
              ? describeAcquisition(gathering.item_id, gathering.collected)
              : null,
        }
      }

      const { collected, target, remaining_ms: remainingMs } = gathering
      if (command.sequence <= collected) {
        return {
          character: presentCharacter(character, character.entries),
          acquired: describeAcquisition(gathering.item_id, 1),
          collected,
          nextInMs:
            gathering.stopped || gathering.expired || collected === target
              ? null
              : Math.max(0, remainingMs),
        }
      }
      if (gathering.stopped || gathering.expired || collected === target)
        throw new GatheringError('GAT-05')
      if (command.sequence !== collected + 1) throw new GatheringError('GAT-07')
      if (character.inventoryRevision !== gathering.revision)
        throw new InventoryError('INV-03')
      if (remainingMs > 0) throw new GatheringError('GAT-06', remainingMs)

      const acquisition = await acquireInventoryItem(
        client,
        character,
        gathering.item_id,
        1,
      )
      await client.query(
        `UPDATE character_gathering SET collected = $2, revision = $3,
           ready_at = clock_timestamp() + duration_ms * interval '1 millisecond' WHERE character_id = $1`,
        [
          character.id,
          command.sequence,
          acquisition.character.inventoryRevision,
        ],
      )
      return {
        ...acquisition,
        collected: command.sequence,
        nextInMs: command.sequence === target ? null : gathering.duration_ms,
      }
    })()
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
