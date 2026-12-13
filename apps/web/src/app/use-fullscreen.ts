import { useEffect, useRef } from 'react'

export function useFullscreen() {
  const attempted = useRef(false)

  useEffect(() => {
    const root = document.documentElement
    if (!document.fullscreenEnabled || !root.requestFullscreen) return

    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }

    function enter(event: Event) {
      if (attempted.current || !event.isTrusted) return
      if (event instanceof PointerEvent) {
        if (!event.isPrimary || event.button !== 0) return
        if (event.type === 'pointerdown' && event.pointerType !== 'mouse')
          return
        if (event.type === 'pointerup' && event.pointerType === 'mouse') return
      }
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape' || event.repeat || event.isComposing) return
      }
      if (navigator.userActivation?.isActive === false) return

      attempted.current = true
      controller.abort()
      if (!document.fullscreenElement) {
        void root.requestFullscreen().catch(() => {})
      }
    }

    document.addEventListener('pointerdown', enter, options)
    document.addEventListener('pointerup', enter, options)
    document.addEventListener('keydown', enter, options)
    document.addEventListener('click', enter, options)
    return () => controller.abort()
  }, [])
}
