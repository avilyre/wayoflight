import { createPool, hostedSchema, verifiedDatabaseUrl } from './database.js'
import { migrate } from './migrate.js'
import { migrationFailure } from './migration-diagnostics.js'

const remote = process.env.MIGRATION_DATABASE_URL
let pool: ReturnType<typeof createPool> | undefined

try {
  pool = createPool(remote ? verifiedDatabaseUrl(remote) : undefined)
  await migrate(pool, { schema: remote ? hostedSchema : undefined })
  console.log('Database migrations applied')
} catch (error) {
  const message = migrationFailure(error, pool ? 'migration' : 'configuration')
  console.error(
    process.env.GITHUB_ACTIONS === 'true' ? `::error::${message}` : message,
  )
  process.exitCode = 1
} finally {
  await pool?.end()
}
