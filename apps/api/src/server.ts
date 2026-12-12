import { access } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { buildApp } from './app.js'

const port = Number(process.env.PORT ?? '3000')
const webRoot = process.env.WEB_ROOT ? resolve(process.env.WEB_ROOT) : undefined
const app = buildApp({ logger: true, webRoot })

try {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535')
  }
  if (webRoot) {
    await access(join(webRoot, 'index.html'))
    await access(join(webRoot, 'assets'))
  }
  await app.listen({ host: '0.0.0.0', port })
} catch (error) {
  app.log.error(error, 'Server failed to start')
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
