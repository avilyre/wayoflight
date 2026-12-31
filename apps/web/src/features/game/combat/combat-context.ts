import { createContext } from 'react'

export type Encounter = {
  locationId: string
  areaId: string
  explorationRevision: number
  sceneImage: string
  sceneName: string
  trigger: HTMLElement
}

export const CombatContext = createContext<{
  start: (encounter: Encounter) => void
  overlayActive: boolean
} | null>(null)
