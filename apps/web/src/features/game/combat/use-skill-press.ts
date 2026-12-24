import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'

const longPressMs = 500
const dragCancelPx = 10

export function useSkillPress({
  unavailable,
  onUse,
  onDetails,
}: {
  unavailable: boolean
  onUse: () => void
  onDetails: () => void
}) {
  const timer = useRef<number>(undefined)
  const origin = useRef<{ x: number; y: number; id: number }>(undefined)
  const suppressClick = useRef(false)

  function clearPress() {
    window.clearTimeout(timer.current)
    origin.current = undefined
  }

  useEffect(() => clearPress, [])

  return {
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      if (!unavailable && (event.detail === 0 || !suppressClick.current))
        onUse()
    },
    buttonProps: {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        if (!event.isPrimary || event.button !== 0) return
        clearPress()
        suppressClick.current = unavailable
        origin.current = {
          x: event.clientX,
          y: event.clientY,
          id: event.pointerId,
        }
        event.currentTarget.setPointerCapture(event.pointerId)
        timer.current = window.setTimeout(() => {
          suppressClick.current = true
          clearPress()
          onDetails()
        }, longPressMs)
      },
      onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
        const start = origin.current
        if (
          start?.id === event.pointerId &&
          Math.hypot(event.clientX - start.x, event.clientY - start.y) >
            dragCancelPx
        ) {
          suppressClick.current = true
          clearPress()
        }
      },
      onPointerUp: clearPress,
      onPointerCancel: () => {
        suppressClick.current = true
        clearPress()
      },
      onLostPointerCapture: clearPress,
      onContextMenu: (event: MouseEvent<HTMLButtonElement>) =>
        event.preventDefault(),
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.shiftKey && event.key === 'Enter') {
          event.preventDefault()
          if (!event.repeat) onDetails()
        }
      },
    },
  }
}
