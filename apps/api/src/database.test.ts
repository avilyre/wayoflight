import { afterEach, describe, expect, it, vi } from 'vitest'
import { databaseSchema, databaseUrl, localDatabaseUrl } from './database.js'

afterEach(() => vi.unstubAllEnvs())

describe('database configuration', () => {
  it('keeps the local database and default schema in development', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('DATABASE_URL', undefined)
    expect(databaseUrl()).toBe(localDatabaseUrl)
    expect(databaseSchema()).toBeUndefined()
  })

  it('uses the existing hosted schema with verified TLS in production', () => {
    const url = 'postgresql://test@db.example/wayoflight?sslmode=verify-full'
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('DATABASE_URL', url)
    expect(databaseUrl()).toBe(url)
    expect(databaseSchema()).toBe('wayoflight')
  })

  it.each(['', '?sslmode=require', '?sslmode=verify-full&uselibpqcompat=true'])(
    'rejects a remote URL without the required TLS policy (%s)',
    (query) => {
      vi.stubEnv('NODE_ENV', 'production')
      vi.stubEnv(
        'DATABASE_URL',
        `postgresql://test@db.example/wayoflight${query}`,
      )
      expect(() => databaseUrl()).toThrow('sslmode=verify-full')
    },
  )
})
