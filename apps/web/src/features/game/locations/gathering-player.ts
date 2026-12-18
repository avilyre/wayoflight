import { createContext } from 'react'
import type { Character } from '@/shared/lib/character'

export interface GatheringPlayer {
  player: Character
  applyCharacter: (character: Character) => void
  reconcile?: (code: string) => Promise<Character | undefined>
}

export const GatheringPlayerContext = createContext<GatheringPlayer | null>(
  null,
)
