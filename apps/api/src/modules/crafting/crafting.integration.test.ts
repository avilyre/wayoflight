import { randomUUID } from 'node:crypto'
import { expect, it } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'

const { app, pool, origin, signIn, create, read } = integrationContext()
const route = '/api/characters/me/crafting'

async function fixture() {
  const cookie = await signIn('smith')
  expect((await create(cookie, 'Ferreiro')).statusCode).toBe(201)
  const catalog = (await read(cookie, 'me/crafting')).json()
  const characterId = catalog.characterId as string
  const command = {
    characterId,
    revision: catalog.revision,
    recipeId: 'craft_simple_sword',
    quantity: 1,
  }
  const submit = (payload: object) =>
    app.inject({
      method: 'POST',
      url: route,
      headers: { origin, cookie },
      payload,
    })
  async function seed() {
    for (const itemId of ['mat_wood', 'mat_stone']) {
      await pool.query(
        'INSERT INTO character_items (id, character_id, item_id, quantity) VALUES ($1, $2, $3, 2)',
        [randomUUID(), characterId, itemId],
      )
    }
  }
  return { cookie, catalog, characterId, command, submit, seed }
}

it('persists one result and rejects a concurrent command for the same inventory revision', async () => {
  const { cookie, catalog, command, submit, seed } = await fixture()
  expect(catalog.recipes).toHaveLength(22)
  await seed()
  const current = (await read(cookie, 'me/crafting')).json()
  const sword = current.recipes.find(
    ({ id }: { id: string }) => id === command.recipeId,
  )
  expect(sword).toMatchObject({
    maxQuantity: 1,
    item: { projectedAttributes: { strength: expect.any(Number) } },
    requirements: [{ available: 2 }, { available: 2 }],
  })
  const results = await Promise.all([submit(command), submit(command)])
  const success = results.find(({ statusCode }) => statusCode === 200)!
  const conflict = results.find(({ statusCode }) => statusCode === 409)!
  expect(conflict.json()).toEqual({ error: { code: 'INV-03' } })
  expect(success.json()).toMatchObject({
    acquired: { itemId: 'weapon_simple_sword', quantity: 1 },
    character: {
      inventoryRevision: command.revision + 1,
      inventory: [{ itemId: 'weapon_simple_sword' }],
    },
  })
  expect((await read(cookie)).json()).toEqual({
    character: success.json().character,
  })
})

it('rejects malformed, unauthorized and unavailable crafts without changing the inventory', async () => {
  const { cookie, characterId, command, submit, seed } = await fixture()
  const anonymous = await app.inject({ url: route })
  expect([anonymous.statusCode, anonymous.json().error.code]).toEqual([
    401,
    'AUTH-06',
  ])
  for (const [overrides, status, code] of [
    [{ characterId: randomUUID() }, 409, 'INV-03'],
    [{ recipeId: 'unknown' }, 404, 'CRF-02'],
    [{ quantity: 0.5 }, 400, 'CRF-01'],
    [{ outputItemId: 'armor_iron' }, 400, 'CRF-01'],
    [{}, 409, 'CRF-03'],
  ] as const) {
    const result = await submit({ ...command, ...overrides })
    expect([result.statusCode, result.json().error.code]).toEqual([
      status,
      code,
    ])
  }
  await seed()
  const before = (await read(cookie)).json()
  await pool.query(
    "INSERT INTO character_combat (character_id, page_id, state, expires_at) VALUES ($1, $2, '{}', now() + interval '1 minute')",
    [characterId, randomUUID()],
  )
  const battle = await submit(command)
  expect([battle.statusCode, battle.json().error.code]).toEqual([409, 'INV-13'])
  await pool.query('DELETE FROM character_combat WHERE character_id = $1', [
    characterId,
  ])
  await pool.query(
    "INSERT INTO character_rewards (character_id, bundle) VALUES ($1, '{}')",
    [characterId],
  )
  const reward = await submit(command)
  expect([reward.statusCode, reward.json().error.code]).toEqual([409, 'CRF-04'])
  expect((await read(cookie)).json()).toEqual(before)
})

it('rolls back the ingredient consumption when persisting the result fails', async () => {
  const { cookie, command, submit, seed } = await fixture()
  await seed()
  const before = (await read(cookie)).json()
  await pool.query(`
    CREATE FUNCTION reject_forged_sword() RETURNS trigger AS $$
    BEGIN
      RAISE EXCEPTION 'Injected crafting failure';
    END;
    $$ LANGUAGE plpgsql;
    CREATE TRIGGER fail_crafted_output BEFORE INSERT ON character_items
    FOR EACH ROW WHEN (NEW.item_id = 'weapon_simple_sword')
    EXECUTE FUNCTION reject_forged_sword();
  `)
  try {
    const result = await submit(command)
    expect([result.statusCode, result.json().error.code]).toEqual([
      500,
      'CRF-05',
    ])
    expect((await read(cookie)).json()).toEqual(before)
  } finally {
    await pool.query(
      'DROP TRIGGER fail_crafted_output ON character_items; DROP FUNCTION reject_forged_sword()',
    )
  }
})
