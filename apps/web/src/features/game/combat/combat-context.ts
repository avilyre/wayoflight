import { createContext } from 'react'
import type {
  OutdoorLocation,
  LocationResource,
} from '../locations/location-api'

export const CombatContext = createContext<{
  start: (
    location: OutdoorLocation,
    enemy: LocationResource,
    trigger: HTMLElement,
  ) => void
  hideLocation: boolean
} | null>(null)
