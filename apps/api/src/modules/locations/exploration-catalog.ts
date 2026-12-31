import type { enemies } from '../enemies/enemy-catalog.js'
import type { materials } from '../items/material-catalog.js'

type Material = keyof typeof materials
type Enemy = keyof typeof enemies

function area(
  id: string,
  name: string,
  resourceIds: readonly Material[],
  enemyIds: readonly Enemy[],
) {
  return {
    id,
    name,
    image: 'city/' + id,
    resourceIds,
    enemyIds,
  }
}

function path(...areas: ReturnType<typeof area>[]) {
  return areas.map((scene, index) => ({
    ...scene,
    connections: [
      { target: areas[index - 1], direction: 'back' as const },
      { target: areas[index + 1], direction: 'forward' as const },
    ].flatMap(({ target, direction }) =>
      target ? [{ id: target.id, targetAreaId: target.id, direction }] : [],
    ),
  }))
}

export const outdoorAreas = {
  garden: path(
    area(
      'garden_meadow',
      'Campo Florido',
      ['mat_leaves', 'mat_flax', 'mat_flower'],
      ['enemy_slime'],
    ),
    area(
      'garden_pond',
      'Margem do Lago',
      ['mat_water', 'mat_stone', 'mat_wood'],
      ['enemy_slime', 'enemy_wolf'],
    ),
    area(
      'garden_inner',
      'Jardim Profundo',
      ['mat_leaves', 'mat_flower', 'mat_wood'],
      ['enemy_king_slime'],
    ),
  ),
  forest: path(
    area(
      'forest_entrance',
      'Entrada da Floresta',
      ['mat_wood_trunk', 'mat_stone', 'mat_flax'],
      ['enemy_bee'],
    ),
    area(
      'forest_clearing',
      'Clareira',
      ['mat_water', 'mat_leaves', 'mat_flower', 'mat_wood'],
      ['enemy_bee', 'enemy_wild_wolf'],
    ),
    area(
      'forest_deep',
      'Bosque Profundo',
      ['mat_wood_trunk', 'mat_stone', 'mat_leaves'],
      ['enemy_king_wolf'],
    ),
  ),
  mine: path(
    area(
      'mine_entrance',
      'Entrada da Mina',
      ['mat_stone', 'mat_iron_ore'],
      ['enemy_goblin'],
    ),
    area(
      'mine_deep',
      'Profundezas',
      ['mat_stone', 'mat_iron_ore', 'mat_gold_ore'],
      ['enemy_king_goblin'],
    ),
  ),
  ruins: path(
    area(
      'ruins_courtyard',
      'Pátio Abandonado',
      ['mat_stone', 'mat_bone'],
      ['enemy_bandit'],
    ),
    area(
      'ruins_gallery',
      'Galeria em Ruínas',
      ['mat_stone', 'mat_bone'],
      ['enemy_bandit', 'enemy_skeleton'],
    ),
    area(
      'ruins_chamber',
      'Câmara Antiga',
      ['mat_stone', 'mat_bone'],
      ['enemy_king_skull'],
    ),
  ),
}

export type ExplorationArea = ReturnType<typeof path>[number]
