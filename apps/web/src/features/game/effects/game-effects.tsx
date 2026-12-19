import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import './game-effects.css'

type Effect = 'damage' | 'heal'
type ActiveEffect = { type: Effect; id: number }

const EffectsContext = createContext<((effect: Effect) => void) | null>(null)

export function useGameEffects() {
  return useContext(EffectsContext)
}

export function GameEffectsProvider({ children }: { children: ReactNode }) {
  const nextId = useRef(0)
  const [active, setActive] = useState<ActiveEffect[]>([])
  const play = useCallback((type: Effect) => {
    const effect = { type, id: nextId.current++ }
    setActive((current) => [
      ...current.filter((item) => item.type !== type),
      effect,
    ])
  }, [])
  const remove = useCallback((id: number) => {
    setActive((current) => current.filter((item) => item.id !== id))
  }, [])

  return (
    <EffectsContext.Provider value={play}>
      {children}
      {active.length > 0 && <EffectsLayer active={active} remove={remove} />}
    </EffectsContext.Provider>
  )
}

function EffectsLayer({
  active,
  remove,
}: {
  active: ActiveEffect[]
  remove: (id: number) => void
}) {
  const [host] = useState(() => document.createElement('div'))
  const layer = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = layer.current!
    function placeLayer() {
      // Native dialogs make outside elements inert. Keep the visual layer
      // inside the top modal while preserving the active effect elements.
      const parent =
        [...document.querySelectorAll('dialog:modal')].at(-1) ?? document.body
      if (host.parentElement !== parent) {
        if (element.matches(':popover-open')) element.hidePopover()
        parent.append(host)
      }
      if (!element.matches(':popover-open')) element.showPopover()
    }

    placeLayer()
    const observer = new MutationObserver(placeLayer)
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    return () => {
      observer.disconnect()
      host.remove()
    }
  }, [host])

  return createPortal(
    <div
      ref={layer}
      popover="manual"
      aria-hidden="true"
      className="game-effects-layer"
    >
      {active.map(({ id, type }) => (
        <div
          key={id}
          className="game-effect"
          data-effect={type}
          onAnimationEnd={() => remove(id)}
        />
      ))}
    </div>,
    host,
  )
}
