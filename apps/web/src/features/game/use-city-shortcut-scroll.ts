import { useEffect, useRef, useState } from 'react'

export function useCityShortcutScroll() {
  const viewportRef = useRef<HTMLDivElement>(null)
  const buttonsRef = useRef<HTMLDivElement>(null)
  const previousRef = useRef<HTMLButtonElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const [canScrollBack, setCanScrollBack] = useState(false)
  const [canScrollForward, setCanScrollForward] = useState(false)

  useEffect(() => {
    const viewport = viewportRef.current
    const buttons = buttonsRef.current
    if (!viewport || !buttons) return

    const updateScrollState = () => {
      const overflowing = buttons.offsetWidth > viewport.clientWidth
      const hasPrevious = overflowing && viewport.scrollLeft > 1
      const hasMore =
        overflowing &&
        viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1

      if (!hasPrevious && previousRef.current === document.activeElement) {
        buttons.querySelector<HTMLButtonElement>('button:first-child')?.focus({
          preventScroll: true,
        })
      }
      if (!hasMore && moreRef.current === document.activeElement) {
        buttons.querySelector<HTMLButtonElement>('button:last-child')?.focus({
          preventScroll: true,
        })
      }
      setCanScrollBack(hasPrevious)
      setCanScrollForward(hasMore)
    }

    updateScrollState()
    const observer = new ResizeObserver(updateScrollState)
    observer.observe(viewport)
    observer.observe(buttons)
    viewport.addEventListener('scroll', updateScrollState, { passive: true })
    return () => {
      observer.disconnect()
      viewport.removeEventListener('scroll', updateScrollState)
    }
  }, [])

  function scrollPage(direction: -1 | 1) {
    const viewport = viewportRef.current
    if (!viewport) return
    viewport.scrollBy({
      left: direction * Math.max(1, viewport.clientWidth - 48),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  }

  return {
    viewportRef,
    buttonsRef,
    previousRef,
    moreRef,
    canScrollBack,
    canScrollForward,
    scrollPage,
  }
}
