import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildApp, spaRoutes } from '../../app.js'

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

describe('unified web hosting', () => {
  const html = '<!doctype html><title>Caminho da Luz</title>'
  let webRoot: string
  let app: ReturnType<typeof buildApp>

  beforeEach(async () => {
    webRoot = await mkdtemp(join(tmpdir(), 'wayoflight-web-'))
    await mkdir(join(webRoot, 'assets'))
    await writeFile(join(webRoot, 'index.html'), html)
    app = buildApp({ webRoot })
  })

  afterEach(async () => {
    await app.close()
    await rm(webRoot, { recursive: true, force: true })
  })

  it('serves index.html with no-cache for every SPA route including /game/city/market', async () => {
    expect(spaRoutes).toContain('/game/city/market')

    for (const path of spaRoutes) {
      const response = await app.inject(path)
      expect(response.statusCode).toBe(200)
      expect(response.headers['content-type']).toMatch(/^text\/html/)
      expect(response.headers['cache-control']).toBe('no-cache')
      expect(response.body).toBe(html)
    }
  })

  it('returns 404 for unknown client paths', async () => {
    const response = await app.inject('/game/city/unknown')
    expect(response.statusCode).toBe(404)
  })
})
