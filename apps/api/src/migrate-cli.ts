import { createPool, databaseSchema } from './database.js'
import { migrate } from './migrate.js'
import { migrationFailure } from './migration-diagnostics.js'

let pool: ReturnType<typeof createPool> | undefined

try {
  pool = createPool()
  await migrate(pool, { schema: databaseSchema() })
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
