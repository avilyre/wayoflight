import {
  createContext,
  useContext,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Skill } from '@/shared/lib/mastery'
import { SkillUpdateOverlay } from '../masteries/skill-update-overlay'
import type { Character } from '@/shared/lib/character'
import type { AcquiredItem } from './acquired-item'
import { consolidateAcquiredItems } from './consolidate-acquired-items'
import { ItemsAcquiredOverlay } from './items-acquired-overlay'
import { LevelUpOverlay } from './level-up-overlay'

type GameFeedback =
  | {
      type: 'items-acquired'
      items: readonly AcquiredItem[]
      gold?: number
      returnFocus?: HTMLElement
    }
  | {
      type: 'skill-update'
      kind: 'unlocked' | 'upgraded'
      skills: readonly Skill[]
    }
  | { type: 'level-up'; before: Character; after: Character }

const FeedbackContext = createContext<{
  hasFeedback: boolean
  startActivity: () => () => void
  showItemsAcquired: (
    items: readonly AcquiredItem[],
    returnFocus?: HTMLElement,
    gold?: number,
  ) => void
  showSkillUpdate: (
    kind: 'unlocked' | 'upgraded',
    skills: readonly Skill[],
  ) => void
  showLevelUp: (before: Character, after: Character) => void
} | null>(null)

export function useGameFeedback() {
  return useContext(FeedbackContext)
}

export function useFeedbackActivity() {
  const startActivity = useGameFeedback()?.startActivity
  useLayoutEffect(() => startActivity?.(), [startActivity])
}

export function GameFeedbackProvider({ children }: { children: ReactNode }) {
  const [activities, setActivities] = useState(0)
  const startActivity = useCallback(() => {
    setActivities((count) => count + 1)
    return () => setActivities((count) => count - 1)
  }, [])
  const nextId = useRef(0)
  const [queue, setQueue] = useState<(GameFeedback & { id: number })[]>([])
  function enqueue(feedback: GameFeedback) {
    const entry = { ...feedback, id: nextId.current++ }
    setQueue((current) => [...current, entry])
  }

  const active = queue[0]
  const dismiss = () =>
    setQueue((current) => (current[0] === active ? current.slice(1) : current))

  return (
    <FeedbackContext.Provider
      value={{
        hasFeedback: Boolean(active) || activities > 0,
        startActivity,
        showItemsAcquired(items, returnFocus, gold = 0) {
          const consolidated = consolidateAcquiredItems(items)
          const safeGold = Number.isSafeInteger(gold) && gold > 0 ? gold : 0
          if (consolidated.length || safeGold > 0)
            enqueue({
              type: 'items-acquired',
              items: consolidated,
              gold: safeGold,
              returnFocus,
            })
        },
        showSkillUpdate(kind, skills) {
          if (skills.length) enqueue({ type: 'skill-update', kind, skills })
        },
        showLevelUp(before, after) {
          enqueue({ type: 'level-up', before, after })
        },
      }}
    >
      {children}
      {active?.type === 'skill-update' && (
        <SkillUpdateOverlay
          key={active.id}
          kind={active.kind}
          skills={active.skills}
          onClose={dismiss}
        />
      )}
      {active?.type === 'level-up' && (
        <LevelUpOverlay
          key={active.id}
          before={active.before}
          after={active.after}
          onClose={dismiss}
        />
      )}
      {active?.type === 'items-acquired' && (
        <ItemsAcquiredOverlay
          key={active.id}
          items={active.items}
          gold={active.gold}
          returnFocus={active.returnFocus}
          onClose={dismiss}
        />
      )}
    </FeedbackContext.Provider>
  )
}
