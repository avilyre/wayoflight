import fastifyStatic from '@fastify/static'
import Fastify from 'fastify'
import { join } from 'node:path'
import { healthRoutes } from './modules/health/health.routes.js'

interface AppOptions {
  logger?: boolean
  webRoot?: string
}

export function buildApp({ logger = false, webRoot }: AppOptions = {}) {
  const app = Fastify({ logger })
  app.register(healthRoutes)

  if (webRoot) {
    app.register(fastifyStatic, {
      root: join(webRoot, 'assets'),
      prefix: '/assets/',
      maxAge: '1y',
      immutable: true,
    })
    app.get('/', (_request, reply) => {
      return reply
        .header('cache-control', 'no-cache')
        .sendFile('index.html', webRoot, { cacheControl: false })
    })
  }

  return app
}
