import { randomInt, randomUUID } from 'node:crypto'
import { expect, it, vi } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'

vi.mock('node:crypto', async (importOriginal) => {
  const crypto = await importOriginal<typeof import('node:crypto')>()
  return { ...crypto, randomInt: vi.fn(crypto.randomInt) }
})

const context = integrationContext()

async function setup(areaId = 'garden_meadow') {
  const cookie = await context.signIn('fighter')
  const { character } = (await context.create(cookie, 'Fighter')).json()
  const pageId = randomUUID()
  const battleId = randomUUID()
  function post(path: string, payload: object) {
    return context.app.inject({
      method: 'POST',
      url: '/api/characters/me/' + path,
      headers: { cookie, origin: context.origin },
      payload,
    })
  }
  await context.pool.query(
    'INSERT INTO character_exploration (character_id, location_id, area_id, revision) VALUES ($1, $2, $3, 1)',
    [character.id, 'loc_oakhaven_garden', areaId],
  )
  const start = {
    pageId,
    battleId,
    characterId: character.id,
    revision: character.inventoryRevision,
    locationId: 'loc_oakhaven_garden',
    areaId,
    explorationRevision: 1,
  }
  return { post, start, cookie, token: { pageId, battleId }, character }
}

it('validates the location, blocks early actions, and invalidates the old page', async () => {
  const { post, start, token } = await setup()
  const wrong = await post('combat/start', {
    ...start,
    areaId: 'mine_deep',
  })
  expect(wrong.statusCode).toBe(404)
  expect(wrong.json().error.code).toBe('COM-02')
  expect((await post('combat/start', start)).json().battle.phase).toBe(
    'searching',
  )
  const early = await post('combat/action', {
    ...token,
    revision: 0,
    action: 'attack',
  })
  expect(early.statusCode).toBe(409)
  expect(early.json().error.code).toBe('COM-04')
  await post('combat/enter', { pageId: randomUUID() })
  const stale = await post('combat/sync', token)
  expect(stale.statusCode).toBe(409)
  expect(stale.json().error.code).toBe('COM-03')
})

it('commits a victory once, retains drops across page entry, and allows one claim per line', async () => {
  const { post, start, token, character, cookie } = await setup('garden_inner')
  await post('combat/start', start)
  await context.pool.query(
    `UPDATE character_combat SET state = state || '{"hp": 1, "searchUntil": 0, "initiative": {"actor":"player","readyAt":0}}'::jsonb WHERE character_id = $1`,
    [character.id],
  )
  const hit = { ...token, revision: 0, action: 'attack' }
  const results = await Promise.all([
    post('combat/action', hit),
    post('combat/action', hit),
  ])
  expect(results.map((result) => result.statusCode).sort()).toEqual([200, 409])
  const win = results.find((result) => result.statusCode === 200)!.json()
  expect(win.result).toBe('won')
  expect(win.character.gold).toBeGreaterThanOrEqual(20)
  const { reward } = win
  const chest = reward.items.find(
    (item: { itemId: string }) => item.itemId === 'item_chest_rare',
  )
  expect(chest).toMatchObject({ quantity: 1, claimed: false })
  await post('combat/enter', { pageId: randomUUID() })
  const restored = await context.read(cookie, 'me/rewards')
  expect(restored.json().reward.id).toBe(reward.id)
  const protectedClose = await post('rewards/close', {
    rewardId: reward.id,
    abandon: false,
  })
  expect(protectedClose.statusCode).toBe(409)
  expect(protectedClose.json().error.code).toBe('REW-03')
  const claim = { rewardId: reward.id, lineId: chest.id }
  const [first, second] = await Promise.all([
    post('rewards/claim', claim),
    post('rewards/claim', claim),
  ])
  for (const response of [first, second]) {
    expect(response.statusCode).toBe(200)
    expect(
      response
        .json()
        .character.inventory.find(
          (entry: { itemId: string }) => entry.itemId === 'item_chest_rare',
        ).quantity,
    ).toBe(1)
  }
  const closed = await post('rewards/close', {
    rewardId: reward.id,
    abandon: true,
  })
  expect(closed.json().reward).toBeNull()
  const player = closed.json().character
  const open = {
    characterId: player.id,
    rewardId: randomUUID(),
    revision: player.inventoryRevision,
    entryId: player.inventory.find(
      (entry: { itemId: string }) => entry.itemId === 'item_chest_rare',
    ).id,
  }
  const [opened, replayed] = await Promise.all([
    post('inventory/open', open),
    post('inventory/open', open),
  ])
  expect(opened.statusCode).toBe(200)
  expect(['weapon_iron_sword', 'armor_reinforced']).toContain(
    opened.json().reward.items[0].itemId,
  )
  expect(replayed.statusCode).toBe(200)
  expect(replayed.json()).toEqual(opened.json())
})

it.each([
  [
    'item_chest_common',
    [
      'cons_health_potion',
      'cons_honey',
      'weapon_simple_sword',
      'armor_simple',
      'weapon_simple_bow',
    ],
  ],
  ['item_chest_super_rare', ['weapon_compound_bow', 'cloak_explorer']],
  ['item_chest_ultra_rare', ['weapon_steel_sword', 'armor_steel']],
] as const)(
  'opens one chest from the stack using the %s table',
  async (itemId, items) => {
    const { post, character } = await setup()
    const entryId = randomUUID()
    await context.pool.query(
      'INSERT INTO character_items (id, character_id, item_id, quantity) VALUES ($1, $2, $3, 2)',
      [entryId, character.id, itemId],
    )
    const opened = await post('inventory/open', {
      characterId: character.id,
      rewardId: randomUUID(),
      revision: character.inventoryRevision,
      entryId,
    })
    expect(opened.statusCode).toBe(200)
    const { character: updated, reward } = opened.json()
    expect(updated.inventory).toContainEqual(
      expect.objectContaining({ id: entryId, itemId, quantity: 1 }),
    )
    expect(reward.items).toHaveLength(1)
    expect(items).toContain(reward.items[0].itemId)
  },
)

it('persists fractional damage and lets a healing item spend precisely one turn', async () => {
  const { post, start, token, character } = await setup()
  const entryId = randomUUID()
  await context.pool.query(
    `INSERT INTO character_items (id, character_id, item_id, quantity) VALUES ($1, $2, 'cons_honey', 2)`,
    [entryId, character.id],
  )
  await post('combat/start', start)
  await context.pool.query(
    `UPDATE character_combat SET state = state || '{"searchUntil": 0, "initiative": {"from":{"player":0,"enemy":0},"to":{"player":0.9,"enemy":1},"actor":"enemy","readyAt":0,"tie":"player"}}'::jsonb WHERE character_id = $1`,
    [character.id],
  )
  const hurt = await post('combat/sync', token)
  expect(hurt.statusCode).toBe(200)
  expect(hurt.json().character.currentHp).toBeCloseTo(95.5555555556, 8)
  const bypass = await post('inventory/use', {
    characterId: character.id,
    entryId,
    revision: hurt.json().character.inventoryRevision,
  })
  expect(bypass.statusCode).toBe(409)
  expect(bypass.json().error.code).toBe('INV-13')
  await context.pool.query(
    `UPDATE character_combat SET state = jsonb_set(state, '{initiative,readyAt}', '0') WHERE character_id = $1`,
    [character.id],
  )
  const use = { ...token, action: 'use', revision: 1, entryId, quantity: 1 }
  const consumed = await post('combat/action', use)
  expect(consumed.statusCode).toBe(200)
  expect(consumed.json().character).toMatchObject({
    currentHp: 100,
    inventory: [{ id: entryId, quantity: 1 }],
  })
  const replay = await post('combat/action', use)
  expect(replay.statusCode).toBe(409)
  expect(replay.json().error.code).toBe('COM-04')
})

it('finishes a lethal enemy turn with half health and no outstanding reward', async () => {
  const { post, start, token, character, cookie } = await setup()
  await context.pool.query(
    'UPDATE characters SET current_hp = 1.5 WHERE id = $1',
    [character.id],
  )
  await post('combat/start', start)
  await context.pool.query(
    `UPDATE character_combat SET state = state || '{"searchUntil": 0, "initiative": {"actor":"enemy","readyAt":0}}'::jsonb WHERE character_id = $1`,
    [character.id],
  )
  const loss = await post('combat/sync', token)
  expect(loss.statusCode).toBe(200)
  expect(loss.json()).toMatchObject({
    result: 'lost',
    event: { kind: 'hit', amount: 1.5 },
    character: { currentHp: 50, gold: 0, experience: 0 },
  })
  expect((await context.read(cookie, 'me/rewards')).json().reward).toBeNull()
  const retry = await post('combat/sync', token)
  expect(retry.statusCode).toBe(409)
  expect(retry.json().error.code).toBe('COM-03')
})

it('rejects malformed commands with the code for their respective domain', async () => {
  const { post } = await setup()
  for (const [path, code] of [
    ['combat/start', 'COM-01'],
    ['rewards/claim', 'REW-01'],
    ['inventory/open', 'REW-01'],
  ] as const) {
    const response = await post(path, {})
    expect(response.statusCode).toBe(400)
    expect(response.json().error.code).toBe(code)
  }
})

it('rejects synchronization when the battle has expired', async () => {
  const { post, start, token, character } = await setup()
  expect((await post('combat/start', start)).statusCode).toBe(200)
  await context.pool.query(
    "UPDATE character_combat SET expires_at = clock_timestamp() - interval '1 second' WHERE character_id = $1",
    [character.id],
  )
  const response = await post('combat/sync', token)
  expect(response.statusCode).toBe(409)
  expect(response.json().error.code).toBe('COM-03')
})

it('blocks combat until gathering closes and preserves confirmed units', async () => {
  const { post, start, character, cookie } = await setup()
  const created = await post('gathering/start', {
    characterId: character.id,
    revision: 0,
    locationId: start.locationId,
    areaId: start.areaId,
    explorationRevision: start.explorationRevision,
    resourceId: 'mat_leaves',
    quantity: 2,
  })
  expect(created.statusCode).toBe(200)
  const { gatheringId } = created.json()
  await context.pool.query(
    'UPDATE character_gathering SET ready_at = clock_timestamp() WHERE id = $1',
    [gatheringId],
  )
  expect(
    (await post('gathering/collect', { gatheringId, sequence: 1 })).statusCode,
  ).toBe(200)
  const blocked = await post('combat/start', { ...start, revision: 1 })
  expect(blocked.statusCode).toBe(409)
  expect(blocked.json().error.code).toBe('COM-05')
  const stopped = await post('gathering/stop', { gatheringId })
  expect(stopped.statusCode).toBe(200)
  expect(stopped.json().collected).toBe(1)
  expect(
    (await post('combat/start', { ...start, revision: 1 })).statusCode,
  ).toBe(200)
  const read = await context.read(cookie)
  expect(read.json().character.inventory).toMatchObject([
    { itemId: 'mat_leaves', quantity: 1 },
  ])
})

it.each([0, 9999])(
  'resolves a flee roll of %d and advances failed turns',
  async (roll) => {
    const { post, start, token, character } = await setup()
    expect((await post('combat/start', start)).statusCode).toBe(200)
    await context.pool.query(
      `UPDATE character_combat SET state = state || '{"searchUntil": 0, "initiative": {"from":{"player":0,"enemy":0},"to":{"player":1,"enemy":0.8},"actor":"player","readyAt":0,"tie":"player"}}'::jsonb WHERE character_id = $1`,
      [character.id],
    )
    vi.mocked<(max: number) => number>(randomInt).mockReturnValueOnce(roll)
    const attempt = await post('combat/action', {
      ...token,
      action: 'flee',
      revision: 0,
    })
    expect(attempt.statusCode).toBe(200)
    if (roll === 0) {
      expect(attempt.json().result).toBe('fled')
      const stale = await post('combat/sync', token)
      expect(stale.statusCode).toBe(409)
      expect(stale.json().error.code).toBe('COM-03')
    } else {
      expect(attempt.json().battle).toMatchObject({
        revision: 1,
        event: { kind: 'fleeFailed' },
        initiative: { actor: 'enemy' },
      })
    }
  },
)

it('validates skills and atomically credits mastery against duplicate terminal actions', async () => {
  const { post, start, token, character } = await setup()
  await context.pool.query(
    "INSERT INTO character_items (id, character_id, item_id, quantity, equipped_slot) VALUES ($1, $2, 'weapon_simple_sword', 1, 'weapon')",
    [randomUUID(), character.id],
  )
  await context.pool.query(
    "INSERT INTO character_masteries (character_id, family, xp) VALUES ($1, 'sword', 14)",
    [character.id],
  )
  const started = await post('combat/start', start)
  expect(started.json().battle.mastery).toMatchObject({
    family: 'sword',
    level: 4,
  })
  await context.pool.query(
    `UPDATE character_combat SET state = state || '{"hp":1,"initiative":{"actor":"player","readyAt":0}}'::jsonb WHERE character_id = $1`,
    [character.id],
  )
  const command = { ...token, revision: 0, action: 'skill' }
  for (const skillId of ['precise_shot', 'defensive_stance', 'unknown_skill']) {
    const invalid = await post('combat/action', { ...command, skillId })
    expect(invalid.statusCode).toBe(409)
    expect(invalid.json().error.code).toBe('COM-09')
  }
  const use = () =>
    post('combat/action', { ...command, skillId: 'power_strike' })
  const responses = await Promise.all([use(), use()])
  expect(responses.map((response) => response.statusCode).sort()).toEqual([
    200, 409,
  ])
  const victory = responses
    .find((response) => response.statusCode === 200)!
    .json()
  expect(victory.reward.mastery).toMatchObject({
    xp: 2,
    totalXp: 16,
    unlocked: ['defensive_stance'],
  })
  expect(victory.character.masteries).toEqual([
    expect.objectContaining({
      family: 'sword',
      level: 5,
      xp: 16,
    }),
    expect.objectContaining({ family: 'bow', level: 1, xp: 0 }),
  ])
})

it('settles a lethal counterattack from a repeated sync only once', async () => {
  const { post, start, token, character } = await setup()
  await post('combat/start', start)
  await context.pool.query(
    `UPDATE character_combat SET state = state ||
        '{"hp":1,"initiative":{"actor":"enemy","readyAt":0},"mastery":{"family":"sword","level":10,"cooldowns":{},"protection":"counterattack"}}'::jsonb
       WHERE character_id = $1`,
    [character.id],
  )
  const responses = await Promise.all([
    post('combat/sync', token),
    post('combat/sync', token),
  ])
  expect(responses.map((response) => response.statusCode).sort()).toEqual([
    200, 409,
  ])
  expect(
    responses.find((response) => response.statusCode === 200)!.json(),
  ).toMatchObject({
    result: 'won',
    event: { skillId: 'counterattack', protection: 'counterattack', hits: [1] },
    reward: { mastery: { family: 'sword', totalXp: 2 } },
  })
})

it('reports upgraded defense, strengthened attack, and omits falsey event flags', async () => {
  const { post, start, token, character } = await setup()
  await post('combat/start', start)
  await context.pool.query(
    `UPDATE character_combat SET state = state ||
        '{"hp":100,"initiative":{"actor":"player","readyAt":0},"mastery":{"family":"sword","level":7,"cooldowns":{}}}'::jsonb
       WHERE character_id = $1`,
    [character.id],
  )
  const prepared = await post('combat/action', {
    ...token,
    revision: 0,
    action: 'skill',
    skillId: 'defensive_stance',
  })
  expect(prepared.statusCode).toBe(200)
  expect(prepared.json().battle.event).toEqual({
    kind: 'skill',
    skillId: 'defensive_stance',
    hits: [],
    upgraded: true,
  })
  await context.pool.query(
    `UPDATE character_combat SET state = state || '{"initiative":{"actor":"enemy","readyAt":0}}'::jsonb WHERE character_id = $1`,
    [character.id],
  )
  const defended = await post('combat/sync', token)
  expect(defended.statusCode).toBe(200)
  expect(defended.json().battle.event).toEqual({
    kind: 'hit',
    amount: expect.any(Number),
    protection: 'defensive_stance',
    upgraded: true,
  })
  await context.pool.query(
    `UPDATE character_combat SET state = state || '{"initiative":{"actor":"player","readyAt":0}}'::jsonb WHERE character_id = $1`,
    [character.id],
  )
  const boosted = await post('combat/action', {
    ...token,
    revision: 2,
    action: 'attack',
  })
  expect(boosted.statusCode).toBe(200)
  expect(boosted.json().battle.event).toEqual({
    kind: 'attack',
    amount: expect.any(Number),
    strengthened: true,
  })
  await context.pool.query(
    `UPDATE character_combat SET state = state || '{"initiative":{"actor":"player","readyAt":0}}'::jsonb WHERE character_id = $1`,
    [character.id],
  )
  const plain = await post('combat/action', {
    ...token,
    revision: 3,
    action: 'attack',
  })
  expect(plain.statusCode).toBe(200)
  expect(plain.json().battle.event).toEqual({
    kind: 'attack',
    amount: expect.any(Number),
  })
  expect(plain.json().battle.event).not.toHaveProperty('strengthened')
})
