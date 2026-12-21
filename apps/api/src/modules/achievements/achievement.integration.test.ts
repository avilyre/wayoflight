import { grantAchievement } from './grant-achievement.js'
import type { AchievementId } from './achievement-catalog.js'
import { describe, expect, it } from 'vitest'
import { integrationContext } from '../../test/integration-context.js'

const { app, origin, signIn, create, read, pool } = integrationContext()
const path = '/api/characters/me/achievements'
const achievementId = 'foundation_stone'

function command(cookie: string, action: string, payload: object) {
  return app.inject({
    method: 'POST',
    url: `${path}/${action}`,
    headers: { cookie, origin },
    payload,
  })
}

describe('achievements', () => {
  it('grants once, saves equipment, and grants a fresh unlock after replacement', async () => {
    const cookie = await signIn('builder')
    const { character } = (await create(cookie, 'Builder')).json()
    const { characterId, revision, achievements } = (
      await read(cookie, 'me/achievements')
    ).json()
    expect(characterId).toBe(character.id)
    expect(revision).toBe(character.achievementsRevision)
    expect(revision).toBe(1)
    expect(achievements).toEqual([
      {
        id: achievementId,
        name: 'Pedra Fundamental',
        image: 'interface/achievement_foundation_stones',
        description:
          'Você esteve presente quando as primeiras pedras deste mundo foram assentadas. Seu nome faz parte da nossa história.',
        acknowledged: false,
        unlockedAt: expect.any(String),
        equippedSlot: null,
      },
    ])

    const payload = { characterId, revision, achievementId, slot: 2 }
    const equip = await command(cookie, 'equip', payload)
    expect(equip.statusCode).toBe(200)
    expect(equip.json().achievements[0]).toMatchObject({
      acknowledged: true,
      equippedSlot: 2,
    })
    expect((await read(cookie, 'me')).json().character.inventoryRevision).toBe(
      character.inventoryRevision,
    )

    const stale = await command(cookie, 'equip', payload)
    expect(stale.statusCode).toBe(409)
    expect(stale.json()).toEqual({ error: { code: 'ACH-02' } })

    const removed = await command(cookie, 'remove', {
      characterId,
      revision: equip.json().revision,
      achievementId,
    })
    expect(removed.statusCode).toBe(200)
    expect(removed.json().achievements[0]).toMatchObject({
      acknowledged: true,
      equippedSlot: null,
    })

    expect((await create(cookie, 'Builder', characterId)).statusCode).toBe(201)
    const updated = (await read(cookie, 'me/achievements')).json()
    expect(updated.characterId).not.toBe(characterId)
    expect(updated.achievements).toEqual([
      expect.objectContaining({
        id: achievementId,
        acknowledged: false,
        equippedSlot: null,
      }),
    ])
    expect(
      (
        await pool.query(
          'SELECT 1 FROM character_achievements WHERE character_id = $1',
          [characterId],
        )
      ).rowCount,
    ).toBe(0)
  })

  it('rejects invalid slots and unknown achievements, and acknowledges without equipping', async () => {
    const cookie = await signIn('pioneer')
    const { character } = (await create(cookie, 'Pioneer')).json()
    const payload = { characterId: character.id, revision: 1 }
    const invalid = await command(cookie, 'equip', {
      ...payload,
      achievementId,
      slot: 4,
    })
    expect(invalid.statusCode).toBe(400)
    expect(invalid.json()).toEqual({ error: { code: 'ACH-01' } })
    const unknown = await command(cookie, 'equip', {
      ...payload,
      achievementId: 'unknown',
      slot: 2,
    })
    expect(unknown.statusCode).toBe(404)
    expect(unknown.json()).toEqual({ error: { code: 'ACH-03' } })
    const acknowledged = await command(cookie, 'acknowledge', {
      ...payload,
      achievementIds: [achievementId],
    })
    expect(acknowledged.statusCode).toBe(200)
    expect(acknowledged.json().achievements[0]).toMatchObject({
      acknowledged: true,
      equippedSlot: null,
    })
  })

  it('replaces an occupied slot atomically and rejects writes for another character', async () => {
    const cookie = await signIn('mason')
    const { character } = (await create(cookie, 'Mason')).json()
    const stranger = await signIn('stranger')
    const { character: other } = (await create(stranger, 'Stranger')).json()
    await pool.query(
      `INSERT INTO character_achievements (character_id, achievement_id) VALUES ($1, 'fixture_unlock')`,
      [character.id],
    )
    await pool.query(
      `INSERT INTO character_achievement_slots (character_id, slot, achievement_id) VALUES ($1, 3, 'fixture_unlock')`,
      [character.id],
    )
    const rejected = await command(cookie, 'equip', {
      characterId: other.id,
      revision: 1,
      achievementId,
      slot: 3,
    })
    expect(rejected.statusCode).toBe(409)
    expect(rejected.json()).toEqual({ error: { code: 'ACH-02' } })
    const attempts = await Promise.all(
      [2, 3].map((slot) =>
        command(cookie, 'equip', {
          characterId: character.id,
          revision: 1,
          achievementId,
          slot,
        }),
      ),
    )
    expect(attempts.map((response) => response.statusCode).sort()).toEqual([
      200, 409,
    ])
    const state = (await read(cookie, 'me/achievements')).json()
    if (state.achievements[0].equippedSlot === 2) {
      const removed = await command(cookie, 'remove', {
        characterId: character.id,
        revision: state.revision,
        achievementId,
      })
      expect(removed.statusCode).toBe(200)
      const replaced = await command(cookie, 'equip', {
        characterId: character.id,
        revision: removed.json().revision,
        achievementId,
        slot: 3,
      })
      expect(replaced.statusCode).toBe(200)
    }
    expect(
      (
        await pool.query(
          'SELECT slot, achievement_id FROM character_achievement_slots WHERE character_id = $1',
          [character.id],
        )
      ).rows,
    ).toEqual([{ slot: 3, achievement_id: achievementId }])
  })

  it('grants atomically, rejects unknown IDs and serializes concurrent retries', async () => {
    const cookie = await signIn('artisan')
    const { character } = (await create(cookie, 'Artisan')).json()
    await pool.query(
      'DELETE FROM character_achievements WHERE character_id = $1',
      [character.id],
    )
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const revision = await grantAchievement(
        client,
        character.id,
        achievementId,
      )
      expect(revision).toBe(2)
      await client.query('ROLLBACK')
      expect(
        (await read(cookie, 'me')).json().character.achievementsRevision,
      ).toBe(1)
      expect(
        (await read(cookie, 'me/achievements')).json().achievements,
      ).toEqual([])
      await expect(
        grantAchievement(client, character.id, 'unknown' as AchievementId),
      ).rejects.toThrow('Unknown achievement')
    } finally {
      client.release()
    }

    async function grant() {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const revision = await grantAchievement(
          client,
          character.id,
          achievementId,
        )
        await client.query('COMMIT')
        return revision
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      } finally {
        client.release()
      }
    }

    const outcomes = await Promise.all([grant(), grant()])
    expect(outcomes.filter((revision) => revision !== null)).toEqual([2])
    const state = (await read(cookie, 'me/achievements')).json()
    expect(state.revision).toBe(2)
    expect(state.achievements).toHaveLength(1)
    expect(state.achievements[0]).toMatchObject({
      id: achievementId,
      acknowledged: false,
    })
  })
})
