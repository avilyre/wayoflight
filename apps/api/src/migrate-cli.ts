import { createPool, hostedSchema, verifiedDatabaseUrl } from './database.js'
import { migrate } from './migrate.js'

const remote = process.env.MIGRATION_DATABASE_URL
let pool: ReturnType<typeof createPool> | undefined

try {
  pool = createPool(remote ? verifiedDatabaseUrl(remote) : undefined)
  await migrate(pool, { schema: remote ? hostedSchema : undefined })
  console.log('Database migrations applied')
} catch {
  console.error(
    'Database migrations failed. Check the database connection and migration permissions.',
  )
  process.exitCode = 1
} finally {
  await pool?.end()
}
