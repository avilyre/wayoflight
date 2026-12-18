import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'

const { app, pool, origin, signIn, create, read } = integrationContext()

async function createWithInventory(cookie: string, name: string) {
  const response = await create(cookie, name)
  expect(response.statusCode).toBe(201)
  const { character } = response.json()
  await pool.query(
    `INSERT INTO character_items (id, character_id, item_id, quantity, created_at)
     SELECT id, $1, item, quantity, statement_timestamp() + position * interval '1 millisecond'
     FROM unnest($2::uuid[], $3::text[], $4::int[]) WITH ORDINALITY AS items(id, item, quantity, position)`,
    [
      character.id,
      Array.from({ length: 6 }, () => randomUUID()),
      [
        'weapon_simple_sword',
        'armor_simple',
        'cons_health_potion',
        'cons_experience',
        'weapon_iron_axe',
        'armor_iron',
      ],
      [1, 1, 5, 9000, 1, 1],
    ],
  )
  return (await read(cookie)).json().character
}

describe('inventory commands', () => {
  it('serializes inventory commands and preserves the official character across requests', async () => {
    const cookie = await signIn('traveler')
    const otherCookie = await signIn('pilgrim')
    const character = await createWithInventory(cookie, 'Eldrin')
    const other = await createWithInventory(otherCookie, 'Tarin')
    const [sword, , potion] = character.inventory
    await pool.query('UPDATE characters SET current_hp = 5 WHERE id = $1', [
      character.id,
    ])
    function command(
      action: string,
      entryId: string,
      revision: number,
      extra = {},
      session = cookie,
    ) {
      return app.inject({
        method: 'POST',
        url: `/api/characters/me/inventory/${action}`,
        headers: { origin, cookie: session },
        payload: { characterId: character.id, entryId, revision, ...extra },
      })
    }
    async function rejects(
      result: ReturnType<typeof command>,
      status: number,
      code: string,
    ) {
      const response = await result
      expect(response.statusCode).toBe(status)
      expect(response.json()).toEqual({ error: { code } })
    }
    await rejects(command('equip', sword.id, 0, {}, ''), 401, 'AUTH-06')
    await rejects(command('equip', sword.id, 0, {}, otherCookie), 409, 'INV-03')
    await rejects(command('equip', other.inventory[0].id, 0), 404, 'INV-02')
    await rejects(
      command('equip', sword.id, 0, { strength: 99 }),
      400,
      'INV-01',
    )
    await rejects(command('equip', potion.id, 0), 409, 'INV-05')
    const equipped = await command('equip', sword.id, 0)
    expect(equipped.statusCode).toBe(200)
    expect(equipped.json().character).toMatchObject({
      strength: 33,
      inventoryRevision: 1,
    })
    await rejects(
      command('discard', sword.id, 1, { quantity: 1 }),
      409,
      'INV-07',
    )
    const uses = await Promise.all([
      command('use', potion.id, 1, { quantity: 2 }),
      command('use', potion.id, 1, { quantity: 2 }),
    ])
    expect(uses.map((response) => response.statusCode).sort()).toEqual([
      200, 409,
    ])
    expect(
      uses.find((response) => response.statusCode === 409)?.json(),
    ).toEqual({ error: { code: 'INV-03' } })
    await rejects(
      command('discard', potion.id, 2, { quantity: 4 }),
      409,
      'INV-04',
    )
    await rejects(command('use', potion.id, 2, { quantity: 3 }), 409, 'INV-10')
    await rejects(command('use', potion.id, 2, { quantity: 4 }), 409, 'INV-04')
    for (const quantity of [null, 0, -1, 1.5, '2']) {
      await rejects(command('use', potion.id, 2, { quantity }), 400, 'INV-01')
    }
    const current = (await read(cookie)).json().character
    expect(current).toMatchObject({
      currentHp: 65,
      inventoryRevision: 2,
      strength: 33,
    })
    expect(current.inventory).toContainEqual(
      expect.objectContaining({ id: potion.id, quantity: 3 }),
    )
    const replacement = await create(cookie, 'Kaelor', character.id)
    expect(replacement.statusCode).toBe(201)
    expect(
      (
        await pool.query(
          'SELECT id FROM character_items WHERE character_id = $1',
          [character.id],
        )
      ).rowCount,
    ).toBe(0)
  })

  it('swaps gear in a full backpack and blocks consuming at maximum HP', async () => {
    const cookie = await signIn('traveler')
    const character = await createWithInventory(cookie, 'Eldrin')
    const [sword, , potion] = character.inventory
    await pool.query('UPDATE characters SET current_hp = 5 WHERE id = $1', [
      character.id,
    ])
    function command(action: string, entryId: string, revision: number) {
      return app.inject({
        method: 'POST',
        url: `/api/characters/me/inventory/${action}`,
        headers: { origin, cookie },
        payload: { characterId: character.id, entryId, revision },
      })
    }
    expect((await command('equip', sword.id, 0)).statusCode).toBe(200)
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO character_items (id, character_id, item_id, quantity)
       SELECT gen_random_uuid(), $1, 'weapon_simple_sword', 1
       FROM generate_series(1, 5) RETURNING id`,
      [character.id],
    )
    const fullBackpack = (await read(cookie)).json().character
    expect(fullBackpack.equipment.weapon.projectedAttributes).toEqual({
      strength: 30,
      defense: 30,
      speed: 30,
    })
    const blocked = await command('unequip', sword.id, 1)
    expect(blocked.statusCode).toBe(409)
    expect(blocked.json()).toEqual({ error: { code: 'INV-08' } })
    const replacement = rows[0]!.id
    const swap = await command('equip', replacement, 1)
    expect(swap.statusCode).toBe(200)
    const swapped = swap.json().character
    expect(swapped.inventory).toHaveLength(10)
    expect(swapped.equipment.weapon.id).toBe(replacement)
    expect(swapped.inventory).toContainEqual(
      expect.objectContaining({ id: sword.id }),
    )
    expect((await read(cookie)).json().character).toEqual(swapped)
    for (let revision = 2; revision < 6; revision++)
      expect((await command('use', potion.id, revision)).statusCode).toBe(200)
    const full = await command('use', potion.id, 6)
    expect(full.statusCode).toBe(409)
    expect(full.json()).toEqual({ error: { code: 'INV-06' } })
    const state = (await read(cookie)).json().character
    expect(state).toMatchObject({ currentHp: 100, inventoryRevision: 6 })
    expect(state.inventory).toContainEqual(
      expect.objectContaining({ id: potion.id, quantity: 1 }),
    )
  })

  it('keeps the HTTP contract and rolls back an item change if updating HP fails', async () => {
    const cookie = await signIn('traveler')
    const character = await createWithInventory(cookie, 'Eldrin')
    const [sword, , potion] = character.inventory
    const payload = {
      characterId: character.id,
      entryId: potion.id,
      revision: 0,
    }
    async function command(
      action: string,
      body: object,
      requestOrigin = origin,
    ) {
      return app.inject({
        method: 'POST',
        url: `/api/characters/me/inventory/${action}`,
        headers: { cookie, origin: requestOrigin },
        payload: body,
      })
    }
    async function rejects(
      result: ReturnType<typeof command>,
      status: number,
      code: string,
    ) {
      const response = await result
      expect(response.statusCode).toBe(status)
      expect(response.json()).toEqual({ error: { code } })
      expect(response.headers['cache-control']).toBe('no-store')
    }

    await rejects(command('discard', payload), 400, 'INV-01')
    await rejects(
      command('equip', { ...payload, entryId: sword.id, quantity: 1 }),
      400,
      'INV-01',
    )
    await rejects(command('use', payload, 'https://other.test'), 403, 'AUTH-10')
    await rejects(
      command('use', { ...payload, characterId: character.id.toUpperCase() }),
      409,
      'INV-03',
    )

    await pool.query('UPDATE characters SET current_hp = max_hp')
    await rejects(command('use', { ...payload, quantity: 0 }), 409, 'INV-06')
    await pool.query('UPDATE characters SET current_hp = 5')
    const beforeFailure = (await read(cookie)).json()
    await pool.query(
      'ALTER TABLE characters ADD CONSTRAINT reject_healing CHECK (current_hp = 5)',
    )
    try {
      await rejects(command('use', payload), 500, 'INV-09')
      expect((await read(cookie)).json()).toEqual(beforeFailure)
    } finally {
      await pool.query('ALTER TABLE characters DROP CONSTRAINT reject_healing')
    }
    const used = await command('use', payload)
    expect(used.statusCode).toBe(200)
    expect(used.json().character).toMatchObject({
      currentHp: 35,
      inventoryRevision: 1,
      inventory: expect.arrayContaining([
        expect.objectContaining({ id: potion.id, quantity: 4 }),
      ]),
    })
  })
})

it('persists XP and stock together, rejects excess, and serializes competing uses', async () => {
  const cookie = await signIn('traveler')
  const character = await createWithInventory(cookie, 'Eldrin')
  const stars = character.inventory.find(
    (item: { itemId: string }) => item.itemId === 'cons_experience',
  )
  function use(quantity: number, revision: number) {
    return app.inject({
      method: 'POST',
      url: '/api/characters/me/inventory/use',
      headers: { origin, cookie },
      payload: {
        characterId: character.id,
        entryId: stars.id,
        quantity,
        revision,
      },
    })
  }
  const excess = await use(9000, 0)
  expect(excess.statusCode).toBe(409)
  expect(excess.json()).toEqual({ error: { code: 'INV-12' } })
  expect((await read(cookie)).json()).toEqual({ character })

  await pool.query(
    'ALTER TABLE characters ADD CONSTRAINT reject_progression CHECK (level = 1)',
  )
  try {
    const failed = await use(20, 0)
    expect(failed.statusCode).toBe(500)
    expect(failed.json()).toEqual({ error: { code: 'INV-09' } })
    expect((await read(cookie)).json()).toEqual({ character })
  } finally {
    await pool.query(
      'ALTER TABLE characters DROP CONSTRAINT reject_progression',
    )
  }

  const responses = await Promise.all([use(8700, 0), use(8700, 0)])
  const success = responses.find(({ statusCode }) => statusCode === 200)!
  const conflict = responses.find(({ statusCode }) => statusCode === 409)!
  expect(conflict.json()).toEqual({ error: { code: 'INV-03' } })
  expect(success.json().character).toMatchObject({
    level: 30,
    experience: 0,
    experienceForNextLevel: null,
    currentHp: 216,
    maxHp: 216,
    strength: 44.5,
    defense: 37.25,
    speed: 30,
    inventoryRevision: 1,
    inventory: expect.arrayContaining([
      expect.objectContaining({
        id: stars.id,
        quantity: 300,
        maxUsefulQuantity: 0,
      }),
    ]),
  })
  const capped = await use(1, 1)
  expect(capped.statusCode).toBe(409)
  expect(capped.json()).toEqual({ error: { code: 'INV-11' } })
  expect((await read(cookie)).json()).toEqual(success.json())
})
