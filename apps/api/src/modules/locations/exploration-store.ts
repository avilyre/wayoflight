import type { PoolClient } from 'pg'
import { outdoorLocations } from './location-catalog.js'

export interface ExplorationPosition {
  locationId: string | null
  areaId: string | null
  revision: number
}

export async function savePosition(
  client: PoolClient,
  characterId: string,
  revision: number,
  locationId: string | null,
  areaId: string | null,
): Promise<ExplorationPosition> {
  await client.query(
    `INSERT INTO character_exploration (character_id, location_id, area_id, revision)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (character_id) DO UPDATE SET location_id = EXCLUDED.location_id,
       area_id = EXCLUDED.area_id, revision = EXCLUDED.revision`,
    [characterId, locationId, areaId, revision],
  )
  return { locationId, areaId, revision }
}

export async function readPosition(
  client: PoolClient,
  characterId: string,
): Promise<ExplorationPosition> {
  const {
    rows: [position],
  } = await client.query<ExplorationPosition>(
    'SELECT location_id AS "locationId", area_id AS "areaId", revision FROM character_exploration WHERE character_id = $1',
    [characterId],
  )
  if (!position) return { locationId: null, areaId: null, revision: 0 }
  if (position.locationId === null) return position
  const location = outdoorLocations.find(({ id }) => id === position.locationId)
  if (location?.areas.some(({ id }) => id === position.areaId)) return position
  return savePosition(
    client,
    characterId,
    position.revision + 1,
    location?.id ?? null,
    location?.entryAreaId ?? null,
  )
}

export async function activeGathering(client: PoolClient, characterId: string) {
  const {
    rows: [batch],
  } = await client.query<{ id: string; expiresAt: Date }>(
    `SELECT id, ready_at + interval '60 seconds' AS "expiresAt" FROM character_gathering
     WHERE character_id = $1 AND NOT stopped AND collected < target
       AND ready_at + interval '60 seconds' > clock_timestamp()`,
    [characterId],
  )
  return batch ?? null
}
