import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp } from '../../app.js'

describe('standalone API', () => {
  let app: ReturnType<typeof buildApp>

  beforeEach(() => {
    app = buildApp()
  })

  afterEach(async () => {
    await app.close()
  })

  it('reports liveness as JSON without a database or a web build', async () => {
    const response = await app.inject('/api/health/live')

    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toMatch(/^application\/json/)
    expect(response.json()).toEqual({ status: 'ok' })
  })

  it('reports an unconfigured database as unavailable', async () => {
    const response = await app.inject('/api/health/ready')

    expect(response.statusCode).toBe(503)
    expect(response.json()).toEqual({ error: { code: 'HEALTH-01' } })
  })

  it('returns 404 for the site root and for login', async () => {
    expect((await app.inject('/')).statusCode).toBe(404)
    expect(
      (await app.inject({ method: 'POST', url: '/api/auth/login' })).statusCode,
    ).toBe(404)
  })
})
