import Fastify from 'fastify'
import { expect, it } from 'vitest'
import { enemies } from '../enemies/enemy-catalog.js'
import { materials } from '../items/material-catalog.js'
import { outdoorLocations } from './location-catalog.js'
import { presentLocation } from './location-presenter.js'
import { locationRoutes } from './location.routes.js'

it('preserves the catalog and resolves each ordered association', () => {
  expect(Object.keys(materials)).toHaveLength(17)
  expect(Object.keys(enemies)).toHaveLength(11)
  expect(outdoorLocations.map((location) => location.name)).toEqual([
    'Jardim',
    'Floresta',
    'Mina',
    'Ruínas',
  ])
  expect(materials.mat_iron_ore.gathering).toEqual({
    effort: 10,
  })
  expect(materials.mat_bone.gathering).toEqual({ effort: 3 })
  expect(outdoorLocations.map((location) => location.enemyIds.at(-1))).toEqual([
    'enemy_king_slime',
    'enemy_king_wolf',
    'enemy_king_goblin',
    'enemy_king_skull',
  ])

  for (const location of outdoorLocations) {
    const presented = presentLocation(location)
    expect(presented.resources.map((entry) => entry.id)).toEqual(
      location.resourceIds,
    )
    expect(presented.enemies.map((entry) => entry.id)).toEqual(
      location.enemyIds,
    )
    expect(new Set(location.resourceIds).size).toBe(location.resourceIds.length)
    expect(new Set(location.enemyIds).size).toBe(location.enemyIds.length)
  }
})

it('resolves a shared enemy using the same definition in multiple locations', () => {
  const [garden, forest] = outdoorLocations
  const shared = ['enemy_king_slime', 'enemy_wolf'] as const
  const first = presentLocation({ ...garden!, enemyIds: shared })
  const second = presentLocation({ ...forest!, enemyIds: shared })
  expect(first.enemies).toEqual(second.enemies)
  expect(first.resources.find(({ id }) => id === 'mat_stone')).toEqual(
    second.resources.find(({ id }) => id === 'mat_stone'),
  )
})

it.each([200, 401, 500])(
  'responds with %i according to session lookup',
  async (status) => {
    const app = Fastify()
    try {
      await app.register(locationRoutes, {
        prefix: '/api',
        sessionUser: async () => {
          if (status === 500) throw new Error('Lookup failed')
          return status === 200 ? { id: 'account' } : undefined
        },
      })
      const response = await app.inject('/api/locations')
      expect(response.statusCode).toBe(status)
      if (status !== 200) {
        expect(response.json()).toEqual({
          error: { code: status === 401 ? 'AUTH-06' : 'LOC-01' },
        })
        return
      }
      const { locations } = response.json()
      expect(locations).toHaveLength(4)
      expect(locations[0].resources[0]).toEqual({
        id: 'mat_leaves',
        name: materials.mat_leaves.name,
        description: materials.mat_leaves.description,
        image: materials.mat_leaves.image,
      })
      expect(locations[0].enemies[0]).toEqual({
        id: 'enemy_slime',
        name: enemies.enemy_slime.name,
        description: enemies.enemy_slime.description,
        image: enemies.enemy_slime.image,
        goldReward: [2, 4],
        experienceReward: 4,
      })
    } finally {
      await app.close()
    }
  },
)

it('provides eleven reachable scenes and thirty fixed resource points', () => {
  const areas = outdoorLocations.flatMap((location) => location.areas)
  expect(areas).toHaveLength(11)
  expect(areas.flatMap((area) => area.resourcePoints)).toHaveLength(30)
  expect(new Set(areas.map((area) => area.image)).size).toBe(11)
  for (const location of outdoorLocations) {
    expect(location.entryAreaId).toBe(location.areas[0]?.id)
    for (const [index, area] of location.areas.entries()) {
      expect(area.connections.map(({ targetAreaId }) => targetAreaId)).toEqual(
        [location.areas[index - 1]?.id, location.areas[index + 1]?.id].filter(
          Boolean,
        ),
      )
      for (const { x, y } of [...area.resourcePoints, ...area.connections]) {
        expect(x).toBeGreaterThan(0)
        expect(x).toBeLessThan(1)
        expect(y).toBeGreaterThan(0)
        expect(y).toBeLessThan(1)
      }
    }
  }
})
