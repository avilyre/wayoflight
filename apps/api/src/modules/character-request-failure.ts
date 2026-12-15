import type { FastifyRequest } from 'fastify'

export function characterRequestFailure(
  request: FastifyRequest,
  status: number,
  code: string,
) {
  request.log[status >= 500 ? 'error' : 'info'](
    { status, code },
    'Character request failed',
  )
  return { error: { code } }
}
