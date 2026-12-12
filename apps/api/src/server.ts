import { access } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { buildApp } from './app.js'
import { checkDatabase, createPool } from './database.js'

const port = Number(process.env.PORT ?? '3000')
const webRoot = process.env.WEB_ROOT ? resolve(process.env.WEB_ROOT) : undefined
const flyApp = process.env.FLY_APP_NAME
const configuredOrigin =
  process.env.APP_ORIGIN ?? (flyApp ? `https://${flyApp}.fly.dev` : undefined)
const origins = configuredOrigin
  ? [new URL(configuredOrigin).origin]
  : [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      `http://localhost:${port}`,
      `http://127.0.0.1:${port}`,
    ]
function initializePool() {
  try {
    return createPool()
  } catch {
    console.error('Database connection configuration is invalid or missing')
    process.exit(1)
  }
}

const pool = initializePool()
const app = buildApp({
  logger: true,
  webRoot,
  auth: {
    pool,
    origins,
    secure:
      configuredOrigin?.startsWith('https://') ??
      process.env.NODE_ENV === 'production',
    flyProxy: Boolean(flyApp),
  },
})
pool.on('error', () => app.log.error('Idle database connection failed'))

try {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535')
  }
  if (webRoot) {
    await access(join(webRoot, 'index.html'))
    await access(join(webRoot, 'assets'))
  }
  await checkDatabase(pool)
  await app.listen({ host: '0.0.0.0', port })
} catch {
  app.log.error(
    'Server failed to start. Check configuration and database readiness.',
  )
  process.exitCode = 1
  await app.close()
}

async function shutdown() {
  try {
    await app.close()
  } catch (error) {
    app.log.error(error, 'Server failed to shut down')
    process.exitCode = 1
  }
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
