import { access } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { buildApp } from './app.js'
import { checkDatabase, createPool } from './database.js'
import { migrationFailure } from './migration-diagnostics.js'

const port = Number(process.env.PORT ?? '3000')
const webRoot = process.env.WEB_ROOT ? resolve(process.env.WEB_ROOT) : undefined
const production = process.env.NODE_ENV === 'production'
const configuredOrigin = process.env.APP_ORIGIN

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be an integer between 1 and 65535')
  process.exit(1)
}

const publicOrigin =
  configuredOrigin && URL.canParse(configuredOrigin)
    ? new URL(configuredOrigin)
    : undefined
const secure = publicOrigin?.protocol === 'https:'
const localOrigin =
  publicOrigin?.protocol === 'http:' &&
  ['127.0.0.1', '[::1]', 'localhost'].includes(publicOrigin.hostname)

if (
  (configuredOrigin !== undefined &&
    (!publicOrigin ||
      publicOrigin.origin !== configuredOrigin ||
      (!secure && !localOrigin))) ||
  (production && !publicOrigin)
) {
  console.error(
    'APP_ORIGIN must be an HTTPS origin without a path or trailing slash. HTTP is supported on loopback.',
  )
  process.exit(1)
}

const origins = publicOrigin
  ? [publicOrigin.origin]
  : [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      `http://localhost:${port}`,
      `http://127.0.0.1:${port}`,
    ]

function initializePool() {
  try {
    return createPool()
  } catch (error) {
    console.error(migrationFailure(error, 'configuration'))
    process.exit(1)
  }
}

const pool = initializePool()
const app = buildApp({
  logger: true,
  webRoot,
  trustProxy: production && secure,
  auth: { pool, origins, secure },
})
pool.on('error', () => app.log.error('Idle database connection failed'))

let stage = 'web'
try {
  if (webRoot) {
    await access(join(webRoot, 'index.html'))
    await access(join(webRoot, 'assets'))
  }
  stage = 'database'
  await checkDatabase(pool)
  stage = 'listen'
  await app.listen({ host: '0.0.0.0', port })
} catch (error) {
  const message =
    stage === 'database'
      ? migrationFailure(error, 'startup')
      : stage === 'web'
        ? 'Compiled web assets are missing or inaccessible. Check WEB_ROOT.'
        : 'API could not listen on PORT. Check the port and web assets.'
  app.log.error({ stage }, message)
  process.exitCode = 1
  await app.close()
}

async function shutdown() {
  try {
    await app.close()
  } catch {
    app.log.error('Server failed to shut down')
    process.exitCode = 1
  }
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
