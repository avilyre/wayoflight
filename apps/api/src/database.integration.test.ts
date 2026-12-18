import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { buildApp } from './app.js'
import { createPool } from './database.js'
import { migrate } from './migrate.js'
import { integrationContext } from './test/integration-context.js'

const { admin, app, pool, schema, database, origin } = integrationContext()

describe('database deployment', () => {
  it('creates tables in the requested schema and preserves data and migration history on rerun', async () => {
    const { rows: scope } = await pool.query(
      'SELECT current_schema() AS schema',
    )
    expect(scope).toEqual([{ schema }])
    const { rows: tables } = await admin.query(
      'SELECT tablename FROM pg_tables WHERE schemaname = $1 ORDER BY tablename',
      [schema],
    )
    expect(tables.map(({ tablename }) => tablename)).toEqual([
      'auth_attempts',
      'character_combat',
      'character_gathering',
      'character_items',
      'character_rewards',
      'characters',
      'schema_migrations',
      'sessions',
      'users',
    ])
    await pool.query(
      "INSERT INTO users (username, password_hash) VALUES ('migration_test', 'test')",
    )
    await pool.query(
      "INSERT INTO schema_migrations (name) VALUES ('002-retired-test.sql')",
    )
    try {
      await migrate(admin, { schema })
      expect((await pool.query('SELECT username FROM users')).rows).toEqual([
        { username: 'migration_test' },
      ])
      expect(
        (await pool.query('SELECT name FROM schema_migrations ORDER BY name'))
          .rows,
      ).toEqual([
        { name: '001-auth.sql' },
        { name: '002-characters.sql' },
        { name: '002-retired-test.sql' },
        { name: '003-inventory.sql' },
        { name: '004-gathering.sql' },
        { name: '005-combat.sql' },
      ])
    } finally {
      await pool.query(
        "DELETE FROM schema_migrations WHERE name = '002-retired-test.sql'",
      )
    }
  })

  it('reports a migrated database as ready', async () => {
    const response = await app.inject('/api/health/ready')
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ready' })
  })

  it('reports missing tables without affecting liveness', async () => {
    const empty = new URL(database)
    empty.searchParams.set('options', '-c search_path=pg_catalog')
    const emptyPool = createPool(empty.href)
    const degraded = buildApp({ auth: { pool: emptyPool, origins: [origin] } })
    try {
      const ready = await degraded.inject('/api/health/ready')
      expect(ready.statusCode).toBe(503)
      expect(ready.json()).toEqual({ error: { code: 'HEALTH-01' } })
      expect((await degraded.inject('/api/health/live')).statusCode).toBe(200)
    } finally {
      await degraded.close()
    }
  })

  it('rolls back earlier statements when a migration fails', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'wayoflight-migrations-'))
    try {
      await writeFile(
        join(directory, '003-test.sql'),
        'CREATE TABLE migration_probe (id int);',
      )
      await writeFile(
        join(directory, '004-test.sql'),
        'SELECT * FROM missing_relation;',
      )
      await expect(
        migrate(pool, { directory: pathToFileURL(directory + sep) }),
      ).rejects.toThrow()
      const { rows } =
        await pool.query(`SELECT to_regclass('migration_probe') AS probe,
        count(*)::int AS applied FROM schema_migrations WHERE name IN ('003-test.sql', '004-test.sql')`)
      expect(rows).toEqual([{ probe: null, applied: 0 }])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
