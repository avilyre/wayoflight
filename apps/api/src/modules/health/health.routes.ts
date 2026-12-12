import type { FastifyPluginAsync } from 'fastify'

export const healthRoutes: FastifyPluginAsync<{
  checkReady?: () => Promise<void>
}> = async (app, { checkReady }) => {
  app.get('/api/health/live', async () => ({ status: 'ok' }))

  app.get('/api/health/ready', async (request, reply) => {
    reply.header('cache-control', 'no-store')
    try {
      if (!checkReady) throw new Error('Database is not configured')
      await checkReady()
      return { status: 'ready' }
    } catch {
      request.log.warn({ code: 'HEALTH-01' }, 'Database readiness check failed')
      return reply.code(503).send({ error: { code: 'HEALTH-01' } })
    }
  })
}
