import { readdir, readFile } from 'node:fs/promises'
import type { Pool } from 'pg'

const directory = new URL('../migrations/', import.meta.url)

export async function migrate(pool: Pool) {
  const names = (await readdir(directory))
    .filter((name) => /^\d+-[a-z-]+\.sql$/.test(name))
    .sort()
  if (!names.length) throw new Error('No database migrations found')
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(830412221)')
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)',
    )
    const applied = await client.query<{ name: string }>(
      'SELECT name FROM schema_migrations',
    )
    const known = new Set(applied.rows.map(({ name }) => name))
    for (const name of names) {
      if (known.has(name)) continue
      await client.query(await readFile(new URL(name, directory), 'utf8'))
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [
        name,
      ])
    }
    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
