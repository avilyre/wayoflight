import { randomUUID } from 'node:crypto'
import { expect, it } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'
import { deleteExpiredMail, sendCharacterMail } from './mail-store.js'

const { app, pool, origin, signIn, create, read } = integrationContext()

async function createPlayer(username: string, characterName: string) {
  const cookie = await signIn(username)
  const created = await create(cookie, characterName)
  expect(created.statusCode).toBe(201)
  const character = created.json().character
  return { cookie, characterId: character.id as string, character }
}

it('preloads unread status via city-status, lists active mail, and auto-expires 30-day mail', async () => {
  const { cookie, characterId } = await createPlayer('postman', 'Carteiro')

  const initialStatus = await read(cookie, 'me/city-status')
  expect(initialStatus.statusCode).toBe(200)
  expect(initialStatus.json()).toEqual({ mail: { hasUnread: false } })

  const announcement = await sendCharacterMail(pool, characterId, {
    title: 'Boas-vindas a Oakhaven',
    body: 'Primeiro parágrafo do comunicado.\n\nSegundo parágrafo com detalhes.',
  })
  const expiredUnread = await sendCharacterMail(pool, characterId, {
    title: 'Aviso expirado',
    body: 'Este aviso já passou de 30 dias.',
    gold: 100,
    rewards: [{ itemId: 'mat_wood', quantity: 2 }],
  })
  await pool.query(
    `UPDATE character_mail SET expires_at = now() - interval '1 minute' WHERE id = $1`,
    [expiredUnread.id],
  )

  const statusWithUnread = await read(cookie, 'me/city-status')
  expect(statusWithUnread.statusCode).toBe(200)
  expect(statusWithUnread.json()).toEqual({ mail: { hasUnread: true } })

  const list = await read(cookie, 'me/mail')
  expect(list.statusCode).toBe(200)
  expect(list.json().mails).toHaveLength(1)
  expect(list.json().mails[0]).toMatchObject({
    id: announcement.id,
    title: 'Boas-vindas a Oakhaven',
    paragraphs: [
      'Primeiro parágrafo do comunicado.',
      'Segundo parágrafo com detalhes.',
    ],
    gold: 0,
    rewards: [],
    hasRewards: false,
    read: false,
    claimed: false,
  })
  expect(list.json().cityStatus).toEqual({ mail: { hasUnread: true } })

  const remainingExpired = await pool.query(
    'SELECT id FROM character_mail WHERE id = $1',
    [expiredUnread.id],
  )
  expect(remainingExpired.rowCount).toBe(0)
})

it('marks announcements as read idempotently and rejects invalid transitions', async () => {
  const { cookie, characterId } = await createPlayer('reader', 'Leitor')
  const notice = await sendCharacterMail(pool, characterId, {
    title: 'Manutenção programada',
    body: 'O reino passará por manutenção.',
  })
  const gift = await sendCharacterMail(pool, characterId, {
    title: 'Presente do reino',
    body: 'Aproveite sua recompensa.',
    gold: 50,
  })

  const cannotReadGift = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${gift.id}/read`,
    headers: { origin, cookie },
    payload: { characterId },
  })
  expect(cannotReadGift.statusCode).toBe(409)
  expect(cannotReadGift.json().error.code).toBe('MAIL-03')

  const markRead = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${notice.id}/read`,
    headers: { origin, cookie },
    payload: { characterId },
  })
  expect(markRead.statusCode).toBe(200)
  expect(markRead.json().mail).toMatchObject({ id: notice.id, read: true })
  expect(markRead.json().cityStatus).toEqual({ mail: { hasUnread: true } })

  const markAgain = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${notice.id}/read`,
    headers: { origin, cookie },
    payload: { characterId },
  })
  expect(markAgain.statusCode).toBe(200)
  expect(markAgain.json().mail.read).toBe(true)

  const cannotClaimNotice = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${notice.id}/claim`,
    headers: { origin, cookie },
    payload: { characterId, revision: 0 },
  })
  expect(cannotClaimNotice.statusCode).toBe(409)
  expect(cannotClaimNotice.json().error.code).toBe('MAIL-03')
})

it('claims gold and item rewards atomically, blocks when backpack is full, and is idempotent', async () => {
  const { cookie, characterId, character } = await createPlayer(
    'claimer',
    'Resgatador',
  )
  const rewardMail = await sendCharacterMail(pool, characterId, {
    title: 'Recompensa de evento',
    body: 'Parabéns pela participação!\nReceba seu ouro e equipamentos.',
    gold: 250,
    rewards: [
      { itemId: 'mat_wood', quantity: 4 },
      { itemId: 'weapon_simple_sword', quantity: 1 },
    ],
  })

  // Fill backpack so the claim cannot fit the new items.
  const freeSlots =
    (character.inventoryCapacity as number) -
    (character.inventory as unknown[]).length
  for (let i = 0; i < freeSlots; i++) {
    await pool.query(
      'INSERT INTO character_items (id, character_id, item_id, quantity) VALUES ($1, $2, $3, 1)',
      [randomUUID(), characterId, 'weapon_simple_sword'],
    )
  }

  const fullAttempt = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${rewardMail.id}/claim`,
    headers: { origin, cookie },
    payload: { characterId, revision: character.inventoryRevision },
  })
  expect(fullAttempt.statusCode).toBe(409)
  expect(fullAttempt.json().error.code).toBe('INV-08')

  const afterFailed = await read(cookie)
  expect(afterFailed.json().character.gold).toBe(0)
  const statusAfterFailed = await read(cookie, 'me/city-status')
  expect(statusAfterFailed.json()).toEqual({ mail: { hasUnread: true } })

  // Free backpack space and claim successfully.
  await pool.query('DELETE FROM character_items WHERE character_id = $1', [
    characterId,
  ])

  const claimed = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${rewardMail.id}/claim`,
    headers: { origin, cookie },
    payload: { characterId, revision: character.inventoryRevision },
  })
  expect(claimed.statusCode).toBe(200)
  expect(claimed.json()).toMatchObject({
    acquiredGold: 250,
    acquiredItems: [
      { itemId: 'mat_wood', quantity: 4, stackable: true },
      { itemId: 'weapon_simple_sword', quantity: 1, stackable: false },
    ],
    mail: { id: rewardMail.id, read: true, claimed: true },
    cityStatus: { mail: { hasUnread: false } },
  })
  expect(claimed.json().character.gold).toBe(250)

  const claimedAgain = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${rewardMail.id}/claim`,
    headers: { origin, cookie },
    payload: {
      characterId,
      revision: claimed.json().character.inventoryRevision,
    },
  })
  expect(claimedAgain.statusCode).toBe(200)
  expect(claimedAgain.json().acquiredGold).toBe(0)
  expect(claimedAgain.json().acquiredItems).toEqual([])
  expect(claimedAgain.json().character.gold).toBe(250)
})

it('rejects unauthenticated, malformed, missing, and expired mail requests with domain codes', async () => {
  const unauth = await app.inject({
    method: 'GET',
    url: '/api/characters/me/city-status',
  })
  expect(unauth.statusCode).toBe(401)
  expect(unauth.json().error.code).toBe('AUTH-06')

  const { cookie, characterId } = await createPlayer('validator', 'Validador')

  const badId = await app.inject({
    method: 'POST',
    url: '/api/characters/me/mail/not-a-uuid/read',
    headers: { origin, cookie },
    payload: { characterId },
  })
  expect(badId.statusCode).toBe(400)
  expect(badId.json().error.code).toBe('MAIL-01')

  const missing = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${randomUUID()}/read`,
    headers: { origin, cookie },
    payload: { characterId },
  })
  expect(missing.statusCode).toBe(404)
  expect(missing.json().error.code).toBe('MAIL-02')

  const stale = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${randomUUID()}/claim`,
    headers: { origin, cookie },
    payload: { characterId, revision: 99 },
  })
  expect(stale.statusCode).toBe(409)
  expect(stale.json().error.code).toBe('INV-03')

  const expired = await sendCharacterMail(pool, characterId, {
    title: 'Expirado',
    body: 'Conteúdo expirado',
  })
  await pool.query(
    `UPDATE character_mail SET expires_at = now() - interval '1 second' WHERE id = $1`,
    [expired.id],
  )
  await deleteExpiredMail(pool)
  const checkDeleted = await pool.query(
    'SELECT id FROM character_mail WHERE id = $1',
    [expired.id],
  )
  expect(checkDeleted.rowCount).toBe(0)
})

it('enforces origin, payload size/type, combat, pending rewards, and gold overflow rules', async () => {
  const { cookie, characterId, character } = await createPlayer(
    'guard',
    'Guardiao',
  )
  const rewardMail = await sendCharacterMail(pool, characterId, {
    title: 'Tesouro real',
    body: 'Recompensa do reino.',
    gold: 100,
  })

  const badOrigin = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${rewardMail.id}/claim`,
    headers: { origin: 'https://evil.example', cookie },
    payload: { characterId, revision: character.inventoryRevision },
  })
  expect([badOrigin.statusCode, badOrigin.json().error.code]).toEqual([
    403,
    'AUTH-10',
  ])

  const unsupportedType = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${rewardMail.id}/claim`,
    headers: { origin, cookie, 'content-type': 'text/plain' },
    payload: 'invalid',
  })
  expect([
    unsupportedType.statusCode,
    unsupportedType.json().error.code,
  ]).toEqual([415, 'MAIL-01'])

  const tooLarge = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${rewardMail.id}/claim`,
    headers: { origin, cookie, 'content-type': 'application/json' },
    payload: JSON.stringify({
      characterId,
      revision: character.inventoryRevision,
      padding: 'x'.repeat(5000),
    }),
  })
  expect([tooLarge.statusCode, tooLarge.json().error.code]).toEqual([
    413,
    'MAIL-01',
  ])

  await pool.query(
    "INSERT INTO character_combat (character_id, page_id, state, expires_at) VALUES ($1, $2, '{}', now() + interval '1 minute')",
    [characterId, randomUUID()],
  )
  const duringCombat = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${rewardMail.id}/claim`,
    headers: { origin, cookie },
    payload: { characterId, revision: character.inventoryRevision },
  })
  expect([duringCombat.statusCode, duringCombat.json().error.code]).toEqual([
    409,
    'INV-13',
  ])
  await pool.query('DELETE FROM character_combat WHERE character_id = $1', [
    characterId,
  ])

  await pool.query(
    'INSERT INTO character_rewards (character_id, bundle) VALUES ($1, $2::jsonb)',
    [characterId, JSON.stringify({ id: randomUUID(), lines: [] })],
  )
  const pendingRewards = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${rewardMail.id}/claim`,
    headers: { origin, cookie },
    payload: { characterId, revision: character.inventoryRevision },
  })
  expect([pendingRewards.statusCode, pendingRewards.json().error.code]).toEqual(
    [409, 'MAIL-04'],
  )
  await pool.query('DELETE FROM character_rewards WHERE character_id = $1', [
    characterId,
  ])

  await pool.query('UPDATE characters SET gold = 2147483647 WHERE id = $1', [
    characterId,
  ])
  const goldOverflow = await app.inject({
    method: 'POST',
    url: `/api/characters/me/mail/${rewardMail.id}/claim`,
    headers: { origin, cookie },
    payload: { characterId, revision: character.inventoryRevision },
  })
  expect([goldOverflow.statusCode, goldOverflow.json().error.code]).toEqual([
    409,
    'MAIL-04',
  ])
})
