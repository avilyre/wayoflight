import fastifyStatic from '@fastify/static'
import Fastify from 'fastify'
import { join } from 'node:path'
import { checkDatabase } from './database.js'
import { healthRoutes } from './modules/health/health.routes.js'

import { authRoutes, type AuthOptions } from './modules/auth/auth.routes.js'

export const spaRoutes = [
  '/',
  '/welcome',
  '/register',
  '/login',
  '/character-selection',
  '/game',
  '/game/entrance',
  '/game/city',
  '/game/city/market',
  '/game/city/market/store',
  '/character-creation',
] as const

interface AppOptions {
  logger?: boolean
  webRoot?: string
  trustProxy?: boolean
  auth?: AuthOptions
}

export function buildApp({
  logger = false,
  webRoot,
  trustProxy = false,
  auth,
}: AppOptions = {}) {
  const app = Fastify({
    logger,
    trustProxy: trustProxy ? (_address, hop) => hop === 0 : false,
  })
  app.register(healthRoutes, {
    checkReady: auth && (() => checkDatabase(auth.pool)),
  })
  if (auth) app.register(authRoutes, { ...auth, prefix: '/api' })

  if (webRoot) {
    app.register(fastifyStatic, {
      root: join(webRoot, 'assets'),
      prefix: '/assets/',
      maxAge: '1y',
      immutable: true,
    })
    for (const path of spaRoutes)
      app.get(path, (_request, reply) => {
        return reply
          .header('cache-control', 'no-cache')
          .sendFile('index.html', webRoot, { cacheControl: false })
      })
  }

  return app
}
