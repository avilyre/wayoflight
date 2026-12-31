import { expect, it } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'

const { app, pool, origin, signIn, create, read } = integrationContext()

it('validates gathering commands and grants each elapsed unit at most once', async () => {
  const cookie = await signIn('gatherer')
  const { character } = (await create(cookie, 'Eldrin')).json()
  function command(action: string, payload: object, session = cookie) {
    return app.inject({
      method: 'POST',
      url: `/api/characters/me/gathering/${action}`,
      headers: { origin, cookie: session },
      payload,
    })
  }
  async function rejects(
    response: ReturnType<typeof command>,
    status: number,
    code: string,
  ) {
    const result = await response
    expect(result.statusCode).toBe(status)
    expect(result.json().error.code).toBe(code)
    return result.json()
  }
  await pool.query(
    'INSERT INTO character_exploration (character_id, location_id, area_id, revision) VALUES ($1, $2, $3, 1)',
    [character.id, 'loc_oakhaven_garden', 'garden_pond'],
  )
  const start = {
    characterId: character.id,
    revision: 0,
    locationId: 'loc_oakhaven_garden',
    areaId: 'garden_pond',
    explorationRevision: 1,
    resourceId: 'mat_water',
    quantity: 3,
  }
  await rejects(command('start', start, ''), 401, 'AUTH-06')
  await rejects(command('start', { ...start, durationMs: 0 }), 400, 'GAT-01')
  await rejects(command('start', { ...start, revision: 1 }), 409, 'INV-03')
  await rejects(command('start', { ...start, quantity: 11 }), 400, 'INV-01')
  await rejects(
    command('start', { ...start, locationId: 'missing' }),
    404,
    'GAT-02',
  )
  await rejects(
    command('start', { ...start, resourceId: 'mat_iron_ore' }),
    404,
    'GAT-03',
  )
  const started = await command('start', start)
  expect(started.statusCode).toBe(200)
  const { gatheringId, durationMs } = started.json()
  expect(durationMs).toBe(4000)
  const unit = { gatheringId, sequence: 1 }
  await rejects(command('collect', { ...unit, sequence: 2 }), 409, 'GAT-07')
  expect(
    (await rejects(command('collect', unit), 409, 'GAT-06')).remainingMs,
  ).toBeGreaterThan(0)

  await pool.query(
    'UPDATE character_gathering SET ready_at = clock_timestamp() WHERE id = $1',
    [gatheringId],
  )
  const responses = await Promise.all([
    command('collect', unit),
    command('collect', unit),
  ])
  for (const response of responses) {
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      acquired: { itemId: 'mat_water', quantity: 1, stackable: true },
      collected: 1,
      character: {
        experience: 0,
        inventoryRevision: 1,
        inventory: [{ itemId: 'mat_water', quantity: 1 }],
      },
    })
  }
  const stopped = await command('stop', { gatheringId })
  expect(stopped.statusCode).toBe(200)
  expect(stopped.json()).toMatchObject({
    collected: 1,
    acquired: { itemId: 'mat_water', quantity: 1 },
  })
  expect((await command('stop', { gatheringId })).json()).toEqual(
    stopped.json(),
  )
  await rejects(command('collect', { ...unit, sequence: 2 }), 409, 'GAT-05')
  expect((await read(cookie)).json().character.inventory).toMatchObject([
    { itemId: 'mat_water', quantity: 1 },
  ])

  const next = await command('start', { ...start, revision: 1 })
  expect(next.statusCode).toBe(200)
  const nextId = next.json().gatheringId
  const empty = await command('stop', { gatheringId: nextId })
  expect(empty.statusCode).toBe(200)
  expect(empty.json()).toMatchObject({ collected: 0, acquired: null })
})

it('allows gathering into an existing stack with a full backpack and rolls back a rejected grant', async () => {
  const cookie = await signIn('gatherer')
  const { character } = (await create(cookie, 'Eldrin')).json()
  await pool.query(
    `INSERT INTO character_items (id, character_id, item_id, quantity)
     SELECT gen_random_uuid(), $1::uuid, 'weapon_simple_sword', 1 FROM generate_series(1, 9)
     UNION ALL SELECT gen_random_uuid(), $1::uuid, 'mat_stone', 2`,
    [character.id],
  )
  function command(action: string, payload: object) {
    return app.inject({
      method: 'POST',
      url: `/api/characters/me/gathering/${action}`,
      headers: { origin, cookie },
      payload,
    })
  }
  await pool.query(
    'INSERT INTO character_exploration (character_id, location_id, area_id, revision) VALUES ($1, $2, $3, 1)',
    [character.id, 'loc_dunmore_ruins', 'ruins_courtyard'],
  )
  const request = {
    characterId: character.id,
    revision: 0,
    locationId: 'loc_dunmore_ruins',
    areaId: 'ruins_courtyard',
    explorationRevision: 1,
    quantity: 1,
  }
  const full = await command('start', { ...request, resourceId: 'mat_bone' })
  expect(full.statusCode).toBe(409)
  expect(full.json()).toEqual({ error: { code: 'INV-08' } })
  const start = await command('start', { ...request, resourceId: 'mat_stone' })
  expect(start.statusCode).toBe(200)
  const { gatheringId, readyAt, durationMs } = start.json()
  expect(durationMs).toBe(3000)
  expect(Number.isFinite(Date.parse(readyAt))).toBe(true)
  await pool.query(
    'UPDATE character_gathering SET ready_at = clock_timestamp()',
    [],
  )
  await pool.query(
    "ALTER TABLE character_items ADD CONSTRAINT reject_gathered_stone CHECK (item_id <> 'mat_stone' OR quantity <= 2)",
  )
  try {
    const failure = await command('collect', { gatheringId, sequence: 1 })
    expect(failure.statusCode).toBe(500)
    expect(failure.json()).toEqual({ error: { code: 'GAT-08' } })
    expect((await read(cookie)).json().character.inventoryRevision).toBe(0)
  } finally {
    await pool.query(
      'ALTER TABLE character_items DROP CONSTRAINT reject_gathered_stone',
    )
  }
  const success = await command('collect', { gatheringId, sequence: 1 })
  expect(success.statusCode).toBe(200)
  expect(success.json()).toMatchObject({
    collected: 1,
    nextInMs: null,
    character: {
      inventoryRevision: 1,
      inventory: expect.arrayContaining([
        expect.objectContaining({ itemId: 'mat_stone', quantity: 3 }),
      ]),
    },
  })
})
