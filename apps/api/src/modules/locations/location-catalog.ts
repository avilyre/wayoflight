import type { enemies } from '../enemies/enemy-catalog.js'
import type { materials } from '../items/material-catalog.js'

export interface OutdoorLocationDefinition {
  id: string
  cityId: string
  name: string
  description: string
  image: string
  icon?: string
  requiredLevel: number
  resourceIds: readonly (keyof typeof materials)[]
  enemyIds: readonly (keyof typeof enemies)[]
}

export const outdoorLocations: readonly OutdoorLocationDefinition[] = [
  {
    id: 'loc_oakhaven_garden',
    cityId: 'city_oakhaven',
    name: 'Jardim',
    description: 'Grama baixa e cheia de surpresas.',
    image: 'city/garden',
    icon: 'interface/search_grass',
    requiredLevel: 1,
    resourceIds: [
      'mat_leaves',
      'mat_water',
      'mat_wood',
      'mat_stone',
      'mat_flax',
      'mat_flower',
    ],
    enemyIds: ['enemy_slime', 'enemy_wolf', 'enemy_king_slime'],
  },
  {
    id: 'loc_oakhaven_forest',
    cityId: 'city_oakhaven',
    name: 'Floresta',
    description: 'Densa floresta e misteriosa',
    image: 'city/forest',
    icon: 'interface/forest',
    requiredLevel: 1,
    resourceIds: ['mat_wood_trunk', 'mat_stone', 'mat_flax'],
    enemyIds: ['enemy_wild_wolf', 'enemy_bee', 'enemy_king_wolf'],
  },
  {
    id: 'loc_dunmore_mine',
    cityId: 'city_oakhaven',
    name: 'Mina',
    description: 'Um lugar escuro e perigoso.',
    image: 'city/mine',
    requiredLevel: 1,
    resourceIds: ['mat_iron_ore', 'mat_gold_ore', 'mat_stone'],
    enemyIds: ['enemy_goblin', 'enemy_king_goblin'],
  },
  {
    id: 'loc_dunmore_ruins',
    cityId: 'city_oakhaven',
    name: 'Ruínas',
    description: 'Um lugar cheio de perigos',
    image: 'city/ruins',
    requiredLevel: 1,
    resourceIds: ['mat_bone', 'mat_stone'],
    enemyIds: ['enemy_skeleton', 'enemy_bandit', 'enemy_king_skull'],
  },
]
