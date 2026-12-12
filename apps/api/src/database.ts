import { escapeIdentifier, Pool, type QueryConfig } from 'pg'

export const localDatabaseUrl =
  'postgresql://wayoflight:local-development-only@127.0.0.1:5432/wayoflight'

export const hostedSchema = 'wayoflight'

export function databaseUrl() {
  const url = process.env.DATABASE_URL
  if (url) return process.env.FLY_APP_NAME ? verifiedDatabaseUrl(url) : url
  if (process.env.NODE_ENV === 'production')
    throw new Error('DATABASE_URL is required')
  return localDatabaseUrl
}

export function createPool(
  connectionString = databaseUrl(),
  { schema = process.env.FLY_APP_NAME ? hostedSchema : undefined } = {},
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

export function verifiedDatabaseUrl(value: string) {
  if (!URL.canParse(value)) throw new Error('Invalid PostgreSQL connection URL')
  const url = new URL(value)
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    url.searchParams.getAll('sslmode').join() !== 'verify-full' ||
    url.searchParams.has('uselibpqcompat') ||
    url.searchParams.has('ssl')
  ) {
    throw new Error('Remote PostgreSQL requires sslmode=verify-full')
  }
  return value
}

export async function checkDatabase(pool: Pool) {
  const query: QueryConfig & { query_timeout: number } = {
    text: 'SELECT 1 FROM users, sessions, auth_attempts LIMIT 0',
    query_timeout: 2000,
  }
  await pool.query(query)
}
