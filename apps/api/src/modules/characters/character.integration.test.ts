import { describe, expect, it, vi } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'

const { app, signIn, create, read } = integrationContext()

describe('character creation', () => {
  it('persists server-owned defaults and generates a name outside the occupied names', async () => {
    const cookie = await signIn('traveler')
    expect((await read(cookie)).json()).toEqual({ character: null })
    expect((await read(cookie, 'creation')).json()).toEqual({
      modelId: 'male-01',
      initialAttributes: { strength: 30, defense: 30, speed: 30 },
      currentCharacterId: null,
    })
    const response = await create(cookie, 'Eldrin')
    expect(response.statusCode).toBe(201)
    const { character } = response.json()
    expect(character).toEqual({
      id: expect.any(String),
      name: 'Eldrin',
      modelId: 'male-01',
      level: 1,
      experience: 0,
      experienceForNextLevel: 20,
      strength: 30,
      defense: 30,
      speed: 30,
      currentHp: 100,
      maxHp: 100,
      gold: 0,
      inventory: [
        expect.objectContaining({ itemId: 'weapon_simple_sword', quantity: 1 }),
        expect.objectContaining({ itemId: 'armor_simple', quantity: 1 }),
        expect.objectContaining({ itemId: 'cons_health_potion', quantity: 5 }),
        expect.objectContaining({
          itemId: 'cons_experience',
          quantity: 9000,
          maxUsefulQuantity: 8700,
        }),
        expect.objectContaining({ itemId: 'weapon_iron_axe', quantity: 1 }),
        expect.objectContaining({ itemId: 'armor_iron', quantity: 1 }),
      ],
      baseAttributes: { strength: 30, defense: 30, speed: 30 },
      equipment: { weapon: null, armor: null },
      inventoryCapacity: 10,
      inventoryRevision: 0,
      createdAt: expect.any(String),
    })
    expect((await read(cookie)).json()).toEqual({ character })
    const suggested = await read(cookie, 'random-name?exclude=Tarin')
    expect(suggested.statusCode).toBe(200)
    expect(suggested.json().name).toMatch(/^[A-Za-z]{3,20}$/)
    expect(['eldrin', 'tarin']).not.toContain(
      suggested.json().name.toLowerCase(),
    )
  })

  it.each(['production', 'preview', 'development'])(
    'controls the kit in %s',
    async (environment) => {
      const cookie = await signIn('traveler')
      vi.stubEnv('NODE_ENV', environment)
      try {
        const response = await create(cookie, 'Eldrin')
        expect(response.statusCode).toBe(201)
        expect(response.json().character.currentHp).toBe(100)
        expect(response.json().character.inventory).toHaveLength(
          environment === 'development' ? 6 : 0,
        )
      } finally {
        vi.unstubAllEnvs()
      }
    },
  )

  it('rolls back name conflicts, rejects stale confirmation and allows reuse and release', async () => {
    const first = await signIn('traveler')
    const second = await signIn('pilgrim')
    const old = (await create(first, 'Tarin')).json().character
    expect((await create(second, 'Eldrin')).statusCode).toBe(201)
    const occupied = await create(first, 'ELDRIN', old.id)
    expect(occupied.statusCode).toBe(409)
    expect(occupied.json()).toEqual({ error: { code: 'CHAR-02' } })
    expect((await read(first)).json().character).toEqual(old)
    const restarted = await create(first, 'tARIN', old.id)
    expect(restarted.statusCode).toBe(201)
    const current = restarted.json().character
    expect(current.id).not.toBe(old.id)
    expect(current.name).toBe('tARIN')
    const stale = await create(first, 'Kaelor', old.id)
    expect(stale.statusCode).toBe(409)
    expect(stale.json()).toEqual({ error: { code: 'CHAR-04' } })
    expect((await create(first, 'Kaelor', current.id)).statusCode).toBe(201)
    expect(
      (await create(second, 'TARIN', (await read(second)).json().character.id))
        .statusCode,
    ).toBe(201)
  })

  it('serializes competing writes for the same account and across accounts', async () => {
    const first = await signIn('traveler')
    const second = await signIn('pilgrim')
    const same = await Promise.all([
      create(first, 'Eldrin'),
      create(first, 'Tarin'),
    ])
    expect(same.map((result) => result.statusCode).sort()).toEqual([201, 409])
    expect(same.find((result) => result.statusCode === 409)?.json()).toEqual({
      error: { code: 'CHAR-04' },
    })
    const firstId = (await read(first)).json().character.id
    const across = await Promise.all([
      create(first, 'Kaelor', firstId),
      create(second, 'KAELOR'),
    ])
    expect(across.map((result) => result.statusCode).sort()).toEqual([201, 409])
    expect(across.find((result) => result.statusCode === 409)?.json()).toEqual({
      error: { code: 'CHAR-02' },
    })
  })

  it('enforces ownership, origin, payload and the ASCII name rule', async () => {
    const cookie = await signIn('traveler')
    const forbidden = await app.inject({
      method: 'POST',
      url: '/api/characters',
      headers: { cookie },
      payload: {},
    })
    expect(forbidden.statusCode).toBe(403)
    expect(forbidden.json()).toEqual({ error: { code: 'AUTH-10' } })
    const missing = await read('')
    expect(missing.statusCode).toBe(401)
    expect(missing.json()).toEqual({ error: { code: 'AUTH-06' } })
    for (const name of [
      'Ab',
      'A'.repeat(21),
      'João',
      'A B',
      'ABC\n',
      'Ab1',
      'A_B',
    ]) {
      const invalid = await create(cookie, name)
      expect(invalid.statusCode).toBe(400)
      expect(invalid.json()).toEqual({ error: { code: 'CHAR-01' } })
    }
    const model = await create(cookie, 'Kael', null, { modelId: 'unknown' })
    expect(model.statusCode).toBe(400)
    expect(model.json()).toEqual({ error: { code: 'CHAR-03' } })
    const injected = await create(cookie, 'Kael', null, { gold: 100 })
    expect(injected.statusCode).toBe(400)
    expect(injected.json()).toEqual({ error: { code: 'CHAR-09' } })
    const other = await signIn('pilgrim')
    const existing = (await create(other, 'Tarin')).json().character
    const foreign = await create(cookie, 'Kael', existing.id)
    expect(foreign.statusCode).toBe(409)
    expect(foreign.json()).toEqual({ error: { code: 'CHAR-04' } })
    expect((await read(other)).json().character).toEqual(existing)
  })
})
