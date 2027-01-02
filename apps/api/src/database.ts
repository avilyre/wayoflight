import { escapeIdentifier, Pool, type QueryConfig } from 'pg'

export const localDatabaseUrl =
  'postgresql://wayoflight:local-development-only@127.0.0.1:5432/wayoflight'

export function databaseSchema() {
  return process.env.NODE_ENV === 'production' ? 'wayoflight' : undefined
}

export function databaseUrl() {
  const value = process.env.DATABASE_URL
  if (!value) {
    if (databaseSchema()) throw new Error('DATABASE_URL is required')
    return localDatabaseUrl
  }

  const url = new URL(value)
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
    throw new Error('Invalid PostgreSQL connection URL')
  }
  if (
    databaseSchema() &&
    (!['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) ||
      url.searchParams.has('host') ||
      url.searchParams.has('hostaddr'))
  ) {
    if (
      url.searchParams.getAll('sslmode').join() !== 'verify-full' ||
      url.searchParams.has('uselibpqcompat') ||
      url.searchParams.has('ssl')
    ) {
      throw new Error('Remote PostgreSQL requires sslmode=verify-full')
    }
  }
  return value
}

export function createPool(
  connectionString = databaseUrl(),
  { schema = databaseSchema() } = {},
) {
  return new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5000,
    // Set the session path after connecting so Session Pooler can use the same URL format.
    onConnect: schema
      ? async (client) => {
          await client.query(`SET search_path TO ${escapeIdentifier(schema)}`)
        }
      : undefined,
  })
}

export async function checkDatabase(pool: Pool) {
  const query: QueryConfig & { query_timeout: number } = {
    text: 'SELECT inventory_revision, achievements_revision FROM users, sessions, auth_attempts, characters, character_items, character_gathering, character_combat, character_rewards, character_achievements, character_achievement_slots, character_masteries, character_exploration, market_listings, character_mail LIMIT 0',
    query_timeout: 2000,
  }
  await pool.query(query)
}
