import type { enemies } from '../enemies/enemy-catalog.js'
import type { materials } from '../items/material-catalog.js'

type Material = keyof typeof materials
type Enemy = keyof typeof enemies
type Resource = readonly [Material, number, number]

function area(
  id: string,
  name: string,
  resources: readonly Resource[],
  enemyIds: readonly Enemy[],
) {
  return {
    id,
    name,
    image: 'city/' + id,
    resourcePoints: resources.map(([resourceId, x, y]) => ({
      id: resourceId,
      resourceId,
      x,
      y,
    })),
    enemyIds,
  }
}

function path(...areas: ReturnType<typeof area>[]) {
  return areas.map((scene, index) => ({
    ...scene,
    connections: [
      { target: areas[index - 1], direction: 'back' as const, x: 0.5, y: 0.9 },
      {
        target: areas[index + 1],
        direction: 'forward' as const,
        x: 0.62,
        y: 0.44,
      },
    ].flatMap(({ target, direction, x, y }) =>
      target
        ? [{ id: target.id, targetAreaId: target.id, direction, x, y }]
        : [],
    ),
  }))
}

export const outdoorAreas = {
  garden: path(
    area(
      'garden_meadow',
      'Campo Florido',
      [
        ['mat_leaves', 0.18, 0.54],
        ['mat_flax', 0.82, 0.61],
        ['mat_flower', 0.2, 0.81],
      ],
      ['enemy_slime'],
    ),
    area(
      'garden_pond',
      'Margem do Lago',
      [
        ['mat_water', 0.27, 0.55],
        ['mat_stone', 0.79, 0.68],
        ['mat_wood', 0.26, 0.92],
      ],
      ['enemy_slime', 'enemy_wolf'],
    ),
    area(
      'garden_inner',
      'Jardim Profundo',
      [
        ['mat_leaves', 0.22, 0.6],
        ['mat_flower', 0.84, 0.53],
        ['mat_wood', 0.29, 0.92],
      ],
      ['enemy_king_slime'],
    ),
  ),
  forest: path(
    area(
      'forest_entrance',
      'Entrada da Floresta',
      [
        ['mat_wood_trunk', 0.22, 0.54],
        ['mat_stone', 0.82, 0.66],
        ['mat_flax', 0.19, 0.78],
      ],
      ['enemy_bee'],
    ),
    area(
      'forest_clearing',
      'Clareira',
      [
        ['mat_water', 0.24, 0.55],
        ['mat_leaves', 0.77, 0.59],
        ['mat_flower', 0.21, 0.77],
        ['mat_wood', 0.77, 0.79],
      ],
      ['enemy_bee', 'enemy_wild_wolf'],
    ),
    area(
      'forest_deep',
      'Bosque Profundo',
      [
        ['mat_wood_trunk', 0.22, 0.56],
        ['mat_stone', 0.79, 0.68],
        ['mat_leaves', 0.31, 0.78],
      ],
      ['enemy_king_wolf'],
    ),
  ),
  mine: path(
    area(
      'mine_entrance',
      'Entrada da Mina',
      [
        ['mat_stone', 0.23, 0.65],
        ['mat_iron_ore', 0.79, 0.72],
      ],
      ['enemy_goblin'],
    ),
    area(
      'mine_deep',
      'Profundezas',
      [
        ['mat_stone', 0.23, 0.54],
        ['mat_iron_ore', 0.78, 0.68],
        ['mat_gold_ore', 0.24, 0.78],
      ],
      ['enemy_king_goblin'],
    ),
  ),
  ruins: path(
    area(
      'ruins_courtyard',
      'Pátio Abandonado',
      [
        ['mat_stone', 0.22, 0.63],
        ['mat_bone', 0.88, 0.79],
      ],
      ['enemy_bandit'],
    ),
    area(
      'ruins_gallery',
      'Galeria em Ruínas',
      [
        ['mat_stone', 0.22, 0.63],
        ['mat_bone', 0.88, 0.79],
      ],
      ['enemy_bandit', 'enemy_skeleton'],
    ),
    area(
      'ruins_chamber',
      'Câmara Antiga',
      [
        ['mat_stone', 0.22, 0.63],
        ['mat_bone', 0.88, 0.79],
      ],
      ['enemy_king_skull'],
    ),
  ),
}
export type ExplorationArea = ReturnType<typeof path>[number]
