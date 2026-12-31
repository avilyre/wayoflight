import { expect, it } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'

const context = integrationContext()

it('persists only adjacent movements and reconciles abandoned gathering', async () => {
  const cookie = await context.signIn('explorer')
  const { character } = (await context.create(cookie, 'Explorer')).json()
  const locationId = 'loc_oakhaven_garden'
  const start = { characterId: character.id, locationId, revision: 0 }
  function command(path: string, payload: object) {
    return context.app.inject({
      method: 'POST',
      url: '/api/characters/me/' + path,
      headers: { cookie, origin: context.origin },
      payload,
    })
  }
  const malformed = await command('exploration/enter', {
    ...start,
    extra: true,
  })
  expect(malformed.statusCode).toBe(400)
  expect(malformed.json().error.code).toBe('EXP-01')
  const entry = await command('exploration/enter', start)
  expect(entry.json()).toEqual({
    locationId,
    areaId: 'garden_meadow',
    revision: 1,
  })
  const move = {
    ...start,
    areaId: 'garden_meadow',
    connectionId: 'garden_pond',
    revision: 1,
  }
  const jump = await command('exploration/move', {
    ...move,
    connectionId: 'garden_inner',
  })
  expect(jump.statusCode).toBe(403)
  expect(jump.json().error.code).toBe('EXP-03')
  const batch = await command('gathering/start', {
    ...start,
    areaId: 'garden_meadow',
    explorationRevision: 1,
    resourceId: 'mat_leaves',
    quantity: 1,
  })
  expect(batch.statusCode).toBe(200)
  const gatheringId = batch.json().gatheringId
  const pending = (await context.read(cookie, 'me/exploration')).json()
  expect(pending.gathering.id).toBe(gatheringId)
  const blocked = await command('exploration/move', move)
  expect(blocked.statusCode).toBe(409)
  expect(blocked.json().error.code).toBe('EXP-04')
  await context.pool.query(
    "UPDATE character_gathering SET ready_at = clock_timestamp() - interval '61 seconds' WHERE id = $1",
    [gatheringId],
  )
  const duplicate = await Promise.all([
    command('exploration/move', move),
    command('exploration/move', move),
  ])
  expect(duplicate.map(({ statusCode }) => statusCode).sort()).toEqual([
    200, 409,
  ])
  expect(
    duplicate.find(({ statusCode }) => statusCode === 409)?.json().error.code,
  ).toBe('EXP-02')
  const expired = await command('gathering/collect', {
    gatheringId,
    sequence: 1,
  })
  expect(expired.statusCode).toBe(409)
  expect(expired.json().error.code).toBe('GAT-05')
  expect((await context.read(cookie, 'me/exploration')).json()).toEqual({
    locationId,
    areaId: 'garden_pond',
    revision: 2,
    gathering: null,
  })
  expect((await context.read(cookie)).json().character.inventoryRevision).toBe(
    0,
  )
})
