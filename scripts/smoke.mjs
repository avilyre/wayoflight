import console from 'node:console'
import assert from 'node:assert/strict'
import process from 'node:process'
import { setTimeout } from 'node:timers/promises'

const { fetch, AbortSignal, URL } = globalThis

const base = new URL(process.argv[2] ?? 'http://127.0.0.1:3000')
const healthUrl = new URL('/api/health/ready', base)
const attempts = 30

for (let attempt = 1; attempt <= attempts; attempt++) {
  try {
    const response = await fetch(healthUrl, {
      signal: AbortSignal.timeout(8000),
    })
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { status: 'ready' })
    break
  } catch (error) {
    if (attempt === attempts) throw error
    await setTimeout(1000)
  }
}

const live = await fetch(new URL('/api/health/live', base), {
  signal: AbortSignal.timeout(3000),
})
assert.equal(live.status, 200)
assert.deepEqual(await live.json(), { status: 'ok' })

const page = await fetch(base, { signal: AbortSignal.timeout(5000) })
assert.equal(page.status, 200)
assert.match(page.headers.get('content-type') ?? '', /^text\/html/)
assert.equal(page.headers.get('cache-control'), 'no-cache')
const html = await page.text()
assert.match(html, /<title>Caminho da Luz<\/title>/)
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)]
assert(assets.some(([, asset]) => asset.endsWith('.js')))
assert(assets.some(([, asset]) => asset.endsWith('.css')))
for (const [, asset] of assets) {
  const response = await fetch(new URL(asset, base), {
    signal: AbortSignal.timeout(5000),
  })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('cache-control') ?? '', /immutable/)
  assert((await response.arrayBuffer()).byteLength > 0)
}

for (const path of [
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
]) {
  const response = await fetch(new URL(path, base), {
    signal: AbortSignal.timeout(5000),
  })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type') ?? '', /^text\/html/)
  assert.equal(await response.text(), html)
}

const missing = await fetch(new URL('/api/does-not-exist', base), {
  method: 'POST',
  signal: AbortSignal.timeout(5000),
})
assert.equal(missing.status, 404)
assert.match(missing.headers.get('content-type') ?? '', /^application\/json/)
console.log(`Unified deployment passed HTTP smoke checks at ${base.origin}`)
