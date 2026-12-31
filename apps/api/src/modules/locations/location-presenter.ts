import { enemies } from '../enemies/enemy-catalog.js'
import { materials } from '../items/material-catalog.js'
import type { OutdoorLocationDefinition } from './location-catalog.js'

export function presentLocation({
  id,
  name,
  description,
  image,
  icon,
  entryAreaId,
  areas,
  resourceIds,
  enemyIds,
}: OutdoorLocationDefinition) {
  return {
    id,
    name,
    description,
    image,
    icon,
    entryAreaId,
    areas,
    resources: resourceIds.map((id) => {
      const { name, description, image } = materials[id]
      return { id, name, description, image }
    }),
    enemies: enemyIds.map((id) => {
      const { name, description, image, experienceReward, goldReward } =
        enemies[id]
      return { id, name, description, image, experienceReward, goldReward }
    }),
  }
}
