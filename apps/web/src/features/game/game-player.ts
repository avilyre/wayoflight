import { createContext } from 'react'
import type { Character } from '@/shared/lib/character'

export interface GamePlayer {
  openAchievements?: () => void
  player: Character
  applyCharacter: (character: Character) => void
  reconcile?: (code: string) => Promise<Character | undefined>
}

export const GamePlayerContext = createContext<GamePlayer | null>(null)
