import fastifyStatic from '@fastify/static'
import Fastify from 'fastify'
import { join } from 'node:path'
import { healthRoutes } from './modules/health/health.routes.js'

import { authRoutes, type AuthOptions } from './modules/auth/auth.routes.js'

interface AppOptions {
  logger?: boolean
  webRoot?: string
  auth?: AuthOptions
}

export function buildApp({ logger = false, webRoot, auth }: AppOptions = {}) {
  const app = Fastify({ logger })
  app.register(healthRoutes)
  if (auth) app.register(authRoutes, { ...auth, prefix: '/api' })

  if (webRoot) {
    app.register(fastifyStatic, {
      root: join(webRoot, 'assets'),
      prefix: '/assets/',
      maxAge: '1y',
      immutable: true,
    })
    for (const path of [
      '/',
      '/welcome',
      '/register',
      '/login',
      '/character-selection',
    ])
      app.get(path, (_request, reply) => {
        return reply
          .header('cache-control', 'no-cache')
          .sendFile('index.html', webRoot, { cacheControl: false })
      })
  }

  return app
}
