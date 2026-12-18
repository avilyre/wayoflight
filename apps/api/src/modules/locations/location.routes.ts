import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { outdoorLocations } from './location-catalog.js'
import { presentLocation } from './location-presenter.js'

interface LocationOptions {
  sessionUser: (request: FastifyRequest) => Promise<{ id: string } | undefined>
}

export const locationRoutes: FastifyPluginAsync<LocationOptions> = async (
  app,
  { sessionUser },
) => {
  app.get('/locations', async (request, reply) => {
    try {
      if (!(await sessionUser(request))) {
        request.log.info({ code: 'AUTH-06' }, 'Location request rejected')
        return reply.code(401).send({ error: { code: 'AUTH-06' } })
      }
      return { locations: outdoorLocations.map(presentLocation) }
    } catch (error) {
      request.log.error(
        { err: error, code: 'LOC-01' },
        'Location request failed',
      )
      return reply.code(500).send({ error: { code: 'LOC-01' } })
    }
  })
}
