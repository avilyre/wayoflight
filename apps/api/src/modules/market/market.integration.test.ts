import { randomUUID } from 'node:crypto'
import { expect, it } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'
import { maxPostgresInteger } from '../inventory/inventory-engine.js'
import { outdoorLocations } from '../locations/location-catalog.js'

const { app, pool, origin, signIn, create, read } = integrationContext()

async function createPlayer(
  username: string,
  characterName: string,
  gold = 0,
  items: readonly (readonly [string, number])[] = [],
) {
  const cookie = await signIn(username)
  const created = await create(cookie, characterName)
  expect(created.statusCode).toBe(201)
  const characterId = created.json().character.id as string
  if (gold > 0) {
    await pool.query('UPDATE characters SET gold = $2 WHERE id = $1', [
      characterId,
      gold,
    ])
  }
  const entryIds: Record<string, string[]> = {}
  for (const [itemId, quantity] of items) {
    const id = randomUUID()
    await pool.query(
      'INSERT INTO character_items (id, character_id, item_id, quantity) VALUES ($1, $2, $3, $4)',
      [id, characterId, itemId, quantity],
    )
    entryIds[itemId] ??= []
    entryIds[itemId]!.push(id)
  }
  const snapshot = (await read(cookie)).json().character
  return { cookie, characterId, entryIds, snapshot }
}

it('lists, partially buys, completes purchase, credits seller gold, and removes listings', async () => {
  const seller = await createPlayer('merchant', 'Mercador', 100, [
    ['mat_wood', 10],
    ['weapon_simple_sword', 1],
  ])
  const buyer = await createPlayer('customer', 'Comprador', 500)

  const listWood = await app.inject({
    method: 'POST',
    url: '/api/characters/me/market/listings',
    headers: { origin, cookie: seller.cookie },
    payload: {
      characterId: seller.characterId,
      revision: seller.snapshot.inventoryRevision,
      entryId: seller.entryIds.mat_wood![0]!,
      quantity: 10,
      unitPrice: 5,
    },
  })
  expect(listWood.statusCode).toBe(201)
  const woodListingId = listWood.json().listing.id as string
  expect(listWood.json().listing).toMatchObject({
    category: 'material',
    quantity: 10,
    unitPrice: 5,
    isOwnListing: true,
    item: { itemId: 'mat_wood', quantity: 10 },
  })

  const listSword = await app.inject({
    method: 'POST',
    url: '/api/characters/me/market/listings',
    headers: { origin, cookie: seller.cookie },
    payload: {
      characterId: seller.characterId,
      revision: listWood.json().character.inventoryRevision,
      entryId: seller.entryIds.weapon_simple_sword![0]!,
      quantity: 1,
      unitPrice: 250,
    },
  })
  expect(listSword.statusCode).toBe(201)
  const swordListingId = listSword.json().listing.id as string

  const publicMarket = await read(buyer.cookie, 'me/market')
  expect(publicMarket.statusCode).toBe(200)
  expect(publicMarket.json().listings.map((l: { id: string }) => l.id)).toEqual(
    [swordListingId, woodListingId],
  )
  expect(publicMarket.json().listings[0]).toMatchObject({
    id: swordListingId,
    isOwnListing: false,
    item: { projectedAttributes: { strength: expect.any(Number) } },
  })

  const selfBuy = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${woodListingId}/buy`,
    headers: { origin, cookie: seller.cookie },
    payload: {
      characterId: seller.characterId,
      revision: listSword.json().character.inventoryRevision,
      quantity: 1,
    },
  })
  expect([selfBuy.statusCode, selfBuy.json().error.code]).toEqual([
    409,
    'MKT-07',
  ])

  const partialBuy = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${woodListingId}/buy`,
    headers: { origin, cookie: buyer.cookie },
    payload: {
      characterId: buyer.characterId,
      revision: buyer.snapshot.inventoryRevision,
      quantity: 4,
    },
  })
  expect(partialBuy.statusCode).toBe(200)
  expect(partialBuy.json()).toMatchObject({
    character: {
      gold: 480,
      inventory: [{ itemId: 'mat_wood', quantity: 4 }],
    },
    acquired: { itemId: 'mat_wood', quantity: 4 },
    listing: { id: woodListingId, quantity: 6, unitPrice: 5 },
  })

  const sellerAfterSale = (await read(seller.cookie)).json().character
  expect(sellerAfterSale.gold).toBe(120)

  const nonOwnerRemove = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${woodListingId}/remove`,
    headers: { origin, cookie: buyer.cookie },
    payload: {
      characterId: buyer.characterId,
      revision: partialBuy.json().character.inventoryRevision,
    },
  })
  expect([nonOwnerRemove.statusCode, nonOwnerRemove.json().error.code]).toEqual(
    [404, 'MKT-05'],
  )

  const removeWood = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${woodListingId}/remove`,
    headers: { origin, cookie: seller.cookie },
    payload: {
      characterId: seller.characterId,
      revision: sellerAfterSale.inventoryRevision,
    },
  })
  expect(removeWood.statusCode).toBe(200)
  expect(removeWood.json().character.inventory).toEqual([
    expect.objectContaining({ itemId: 'mat_wood', quantity: 6 }),
  ])

  const store = await read(seller.cookie, 'me/market/store')
  expect(store.statusCode).toBe(200)
  expect(store.json()).toMatchObject({
    maxListings: 5,
    listings: [{ id: swordListingId }],
  })

  const fullBuy = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${swordListingId}/buy`,
    headers: { origin, cookie: buyer.cookie },
    payload: {
      characterId: buyer.characterId,
      revision: partialBuy.json().character.inventoryRevision,
      quantity: 1,
    },
  })
  expect(fullBuy.statusCode).toBe(200)
  expect(fullBuy.json()).toMatchObject({
    character: { gold: 230 },
    acquired: { itemId: 'weapon_simple_sword', quantity: 1 },
    listing: null,
  })
})

it('enforces listing limits, non-tradable restrictions, gold checks, and error codes', async () => {
  const anonymous = await app.inject({ url: '/api/characters/me/market' })
  expect([anonymous.statusCode, anonymous.json().error.code]).toEqual([
    401,
    'AUTH-06',
  ])

  const seller = await createPlayer('limituser', 'Limitado', 0, [
    ['weapon_simple_sword', 1],
    ['weapon_simple_sword', 1],
    ['weapon_simple_sword', 1],
    ['weapon_simple_sword', 1],
    ['weapon_simple_sword', 1],
    ['weapon_simple_sword', 1],
    ['weapon_simple_sword', 1],
    ['item_chest_common', 1],
    ['cons_experience', 5],
  ])
  const poorBuyer = await createPlayer('poorbuyer', 'SemOuro', 10)

  const malformed = await app.inject({
    method: 'POST',
    url: '/api/characters/me/market/listings',
    headers: { origin, cookie: seller.cookie },
    payload: { characterId: 'not-a-uuid' },
  })
  expect([malformed.statusCode, malformed.json().error.code]).toEqual([
    400,
    'MKT-01',
  ])

  const zeroPrice = await app.inject({
    method: 'POST',
    url: '/api/characters/me/market/listings',
    headers: { origin, cookie: seller.cookie },
    payload: {
      characterId: seller.characterId,
      revision: seller.snapshot.inventoryRevision,
      entryId: seller.entryIds.weapon_simple_sword![0]!,
      quantity: 1,
      unitPrice: 0,
    },
  })
  expect([zeroPrice.statusCode, zeroPrice.json().error.code]).toEqual([
    400,
    'MKT-02',
  ])

  const equippedEntryId = seller.entryIds.weapon_simple_sword![6]!
  await pool.query(
    "UPDATE character_items SET equipped_slot = 'weapon' WHERE id = $1",
    [equippedEntryId],
  )

  for (const entryId of [
    equippedEntryId,
    seller.entryIds.item_chest_common![0]!,
    seller.entryIds.cons_experience![0]!,
  ]) {
    const blocked = await app.inject({
      method: 'POST',
      url: '/api/characters/me/market/listings',
      headers: { origin, cookie: seller.cookie },
      payload: {
        characterId: seller.characterId,
        revision: seller.snapshot.inventoryRevision,
        entryId,
        quantity: 1,
        unitPrice: 10,
      },
    })
    expect([blocked.statusCode, blocked.json().error.code]).toEqual([
      409,
      'MKT-03',
    ])
  }

  let revision = seller.snapshot.inventoryRevision as number
  let firstListingId = ''
  for (let i = 0; i < 5; i++) {
    const res = await app.inject({
      method: 'POST',
      url: '/api/characters/me/market/listings',
      headers: { origin, cookie: seller.cookie },
      payload: {
        characterId: seller.characterId,
        revision,
        entryId: seller.entryIds.weapon_simple_sword![i]!,
        quantity: 1,
        unitPrice: 50,
      },
    })
    expect(res.statusCode).toBe(201)
    if (i === 0) firstListingId = res.json().listing.id
    revision = res.json().character.inventoryRevision
  }

  const sixth = await app.inject({
    method: 'POST',
    url: '/api/characters/me/market/listings',
    headers: { origin, cookie: seller.cookie },
    payload: {
      characterId: seller.characterId,
      revision,
      entryId: seller.entryIds.weapon_simple_sword![5]!,
      quantity: 1,
      unitPrice: 50,
    },
  })
  expect([sixth.statusCode, sixth.json().error.code]).toEqual([409, 'MKT-04'])

  const noGold = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${firstListingId}/buy`,
    headers: { origin, cookie: poorBuyer.cookie },
    payload: {
      characterId: poorBuyer.characterId,
      revision: poorBuyer.snapshot.inventoryRevision,
      quantity: 1,
    },
  })
  expect([noGold.statusCode, noGold.json().error.code]).toEqual([409, 'MKT-08'])

  const tooMany = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${firstListingId}/buy`,
    headers: { origin, cookie: poorBuyer.cookie },
    payload: {
      characterId: poorBuyer.characterId,
      revision: poorBuyer.snapshot.inventoryRevision,
      quantity: 2,
    },
  })
  expect([tooMany.statusCode, tooMany.json().error.code]).toEqual([
    409,
    'MKT-06',
  ])

  const missing = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${randomUUID()}/buy`,
    headers: { origin, cookie: poorBuyer.cookie },
    payload: {
      characterId: poorBuyer.characterId,
      revision: poorBuyer.snapshot.inventoryRevision,
      quantity: 1,
    },
  })
  expect([missing.statusCode, missing.json().error.code]).toEqual([
    404,
    'MKT-05',
  ])

  const richBuyer = await createPlayer('richbuyer', 'Rico', 500)
  await pool.query(
    'INSERT INTO character_rewards (character_id, bundle) VALUES ($1, $2::jsonb)',
    [richBuyer.characterId, JSON.stringify({ id: randomUUID(), lines: [] })],
  )
  const blockedByRewards = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${firstListingId}/buy`,
    headers: { origin, cookie: richBuyer.cookie },
    payload: {
      characterId: richBuyer.characterId,
      revision: richBuyer.snapshot.inventoryRevision,
      quantity: 1,
    },
  })
  expect([
    blockedByRewards.statusCode,
    blockedByRewards.json().error.code,
  ]).toEqual([409, 'MKT-10'])

  await pool.query('DELETE FROM character_rewards WHERE character_id = $1', [
    richBuyer.characterId,
  ])
  const outdoor = outdoorLocations[0]!
  await pool.query(
    'INSERT INTO character_exploration (character_id, location_id, area_id, revision) VALUES ($1, $2, $3, 1)',
    [richBuyer.characterId, outdoor.id, outdoor.entryAreaId],
  )
  const outsideCity = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${firstListingId}/buy`,
    headers: { origin, cookie: richBuyer.cookie },
    payload: {
      characterId: richBuyer.characterId,
      revision: richBuyer.snapshot.inventoryRevision,
      quantity: 1,
    },
  })
  expect([outsideCity.statusCode, outsideCity.json().error.code]).toEqual([
    409,
    'MKT-09',
  ])

  await pool.query(
    'DELETE FROM character_exploration WHERE character_id = $1',
    [richBuyer.characterId],
  )
  await pool.query('UPDATE characters SET gold = $2 WHERE id = $1', [
    seller.characterId,
    maxPostgresInteger,
  ])
  const goldOverflow = await app.inject({
    method: 'POST',
    url: `/api/characters/me/market/listings/${firstListingId}/buy`,
    headers: { origin, cookie: richBuyer.cookie },
    payload: {
      characterId: richBuyer.characterId,
      revision: richBuyer.snapshot.inventoryRevision,
      quantity: 1,
    },
  })
  expect([goldOverflow.statusCode, goldOverflow.json().error.code]).toEqual([
    409,
    'MKT-09',
  ])
})
