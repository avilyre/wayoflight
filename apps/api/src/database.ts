import { Pool } from 'pg'

export const localDatabaseUrl =
  'postgresql://wayoflight:local-development-only@127.0.0.1:5432/wayoflight'

export function databaseUrl() {
  const url = process.env.DATABASE_URL
  if (url) return url
  if (process.env.NODE_ENV === 'production')
    throw new Error('DATABASE_URL is required')
  return localDatabaseUrl
}

export function createPool(connectionString = databaseUrl()) {
  return new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000 })
}
