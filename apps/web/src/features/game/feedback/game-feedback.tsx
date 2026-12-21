import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Character } from '@/shared/lib/character'
import type { AcquiredItem } from './acquired-item'
import { consolidateAcquiredItems } from './consolidate-acquired-items'
import { ItemsAcquiredOverlay } from './items-acquired-overlay'
import { LevelUpOverlay } from './level-up-overlay'

type GameFeedback =
  | {
      type: 'items-acquired'
      items: readonly AcquiredItem[]
      returnFocus?: HTMLElement
    }
  | { type: 'level-up'; before: Character; after: Character }

const FeedbackContext = createContext<{
  hasFeedback: boolean
  showItemsAcquired: (
    items: readonly AcquiredItem[],
    returnFocus?: HTMLElement,
  ) => void
  showLevelUp: (before: Character, after: Character) => void
} | null>(null)

export function useGameFeedback() {
  return useContext(FeedbackContext)
}

export function GameFeedbackProvider({ children }: { children: ReactNode }) {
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
        hasFeedback: Boolean(active),
        showItemsAcquired(items, returnFocus) {
          const consolidated = consolidateAcquiredItems(items)
          if (consolidated.length)
            enqueue({
              type: 'items-acquired',
              items: consolidated,
              returnFocus,
            })
        },
        showLevelUp(before, after) {
          enqueue({ type: 'level-up', before, after })
        },
      }}
    >
      {children}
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
          returnFocus={active.returnFocus}
          onClose={dismiss}
        />
      )}
    </FeedbackContext.Provider>
  )
}
