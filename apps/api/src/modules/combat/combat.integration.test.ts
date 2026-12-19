import { randomUUID } from 'node:crypto'
import { expect, it } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'

const context = integrationContext()

async function setup() {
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
  const start = {
    pageId,
    battleId,
    characterId: character.id,
    revision: character.inventoryRevision,
    locationId: 'loc_oakhaven_garden',
    enemyId: 'enemy_slime',
  }
  return { post, start, cookie, token: { pageId, battleId }, character }
}

it('validates the location, blocks early actions, and invalidates the old page', async () => {
  const { post, start, token } = await setup()
  const wrong = await post('combat/start', {
    ...start,
    enemyId: 'enemy_king_goblin',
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
  const { post, start, token, character, cookie } = await setup()
  await post('combat/start', { ...start, enemyId: 'enemy_king_slime' })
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
    character: { currentHp: 50, gold: 0, experience: 0 },
  })
  expect((await context.read(cookie, 'me/rewards')).json().reward).toBeNull()
  const retry = await post('combat/sync', token)
  expect(retry.statusCode).toBe(409)
  expect(retry.json().error.code).toBe('COM-03')
})
