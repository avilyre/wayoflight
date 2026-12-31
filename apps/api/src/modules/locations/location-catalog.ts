import { outdoorAreas, type ExplorationArea } from './exploration-catalog.js'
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
  areas: readonly ExplorationArea[]
  resourceIds: readonly (keyof typeof materials)[]
  entryAreaId: string
  enemyIds: readonly (keyof typeof enemies)[]
}

const locations = [
  {
    id: 'loc_oakhaven_garden',
    cityId: 'city_oakhaven',
    name: 'Jardim',
    description: 'Grama baixa e cheia de surpresas.',
    image: 'city/garden',
    icon: 'interface/search_grass',
    requiredLevel: 1,
    areas: outdoorAreas.garden,
  },
  {
    id: 'loc_oakhaven_forest',
    cityId: 'city_oakhaven',
    name: 'Floresta',
    description: 'Densa floresta e misteriosa',
    image: 'city/forest',
    icon: 'interface/forest',
    requiredLevel: 1,
    areas: outdoorAreas.forest,
  },
  {
    id: 'loc_dunmore_mine',
    cityId: 'city_oakhaven',
    name: 'Mina',
    description: 'Um lugar escuro e perigoso.',
    image: 'city/mine',
    requiredLevel: 1,
    areas: outdoorAreas.mine,
  },
  {
    id: 'loc_dunmore_ruins',
    cityId: 'city_oakhaven',
    name: 'Ruínas',
    description: 'Um lugar cheio de perigos',
    image: 'city/ruins',
    requiredLevel: 1,
    areas: outdoorAreas.ruins,
  },
]

export const outdoorLocations: readonly OutdoorLocationDefinition[] =
  locations.map((location) => ({
    ...location,
    entryAreaId: location.areas[0]!.id,
    resourceIds: [
      ...new Set(
        location.areas.flatMap((area) =>
          area.resourcePoints.map((point) => point.resourceId),
        ),
      ),
    ],
    enemyIds: [...new Set(location.areas.flatMap((area) => area.enemyIds))],
  }))
