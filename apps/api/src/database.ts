import { Pool, type QueryConfig } from 'pg'

export const localDatabaseUrl =
  'postgresql://wayoflight:local-development-only@127.0.0.1:5432/wayoflight'

export function databaseUrl() {
  const url = process.env.DATABASE_URL
  if (url) return process.env.FLY_APP_NAME ? verifiedDatabaseUrl(url) : url
  if (process.env.NODE_ENV === 'production')
    throw new Error('DATABASE_URL is required')
  return localDatabaseUrl
}

export function createPool(connectionString = databaseUrl()) {
  return new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000 })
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
  const hosted = Boolean(process.env.FLY_APP_NAME)
  const query: QueryConfig & { query_timeout: number } = {
    text: `SELECT
      current_user = 'wayoflight_app' AND current_schema() = 'wayoflight' AS hosted
      WHERE NOT EXISTS (SELECT 1 FROM users, sessions, auth_attempts LIMIT 0)`,
    query_timeout: 2000,
  }
  const { rows } = await pool.query<{ hosted: boolean }>(query)
  if (hosted && !rows[0]?.hosted)
    throw new Error('Invalid hosted application role or schema')
}
