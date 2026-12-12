import { createPool } from './database.js'
import { migrate } from './migrate.js'

const pool = createPool()

try {
  await migrate(pool)
  console.log('Database migrations applied')
} catch {
  console.error(
    'Database migrations failed. Check the database connection and migration permissions.',
  )
  process.exitCode = 1
} finally {
  await pool.end()
}
