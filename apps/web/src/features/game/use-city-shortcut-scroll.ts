import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react'

export function useCityShortcutScroll() {
  const viewportRef = useRef<HTMLDivElement>(null)
  const buttonsRef = useRef<HTMLDivElement>(null)
  const previousRef = useRef<HTMLButtonElement>(null)
  const moreRef = useRef<HTMLButtonElement>(null)
  const restoringFocus = useRef(false)
  const [canScrollBack, setCanScrollBack] = useState(false)
  const [canScrollForward, setCanScrollForward] = useState(false)

  const updateScrollState = useCallback(() => {
    const viewport = viewportRef.current
    const buttons = buttonsRef.current
    if (!viewport || !buttons) return

    const container = viewport.parentElement
    const style = getComputedStyle(viewport)
    const padding =
      (parseFloat(style.paddingLeft) || 0) +
      (parseFloat(style.paddingRight) || 0)
    const fitsWithoutArrows =
      container !== null &&
      buttons.offsetWidth + padding <= container.clientWidth + 1
    const overflowing =
      !fitsWithoutArrows && buttons.offsetWidth > viewport.clientWidth
    const hasPrevious = overflowing && viewport.scrollLeft > 1
    const hasMore =
      overflowing &&
      viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1

    const focusTarget =
      !hasPrevious && previousRef.current === document.activeElement
        ? 'button:first-child'
        : !hasMore && moreRef.current === document.activeElement
          ? 'button:last-child'
          : undefined
    if (focusTarget) {
      restoringFocus.current = true
      buttons.querySelector<HTMLButtonElement>(focusTarget)?.focus({
        preventScroll: true,
      })
      restoringFocus.current = false
    }
    setCanScrollBack(hasPrevious)
    setCanScrollForward(hasMore)
  }, [])

  useEffect(() => {
    const viewport = viewportRef.current
    const buttons = buttonsRef.current
    if (!viewport || !buttons) return

    updateScrollState()
    const observer = new ResizeObserver(updateScrollState)
    observer.observe(viewport)
    observer.observe(buttons)
    if (viewport.parentElement) observer.observe(viewport.parentElement)
    viewport.addEventListener('scroll', updateScrollState, { passive: true })
    return () => {
      observer.disconnect()
      viewport.removeEventListener('scroll', updateScrollState)
    }
  }, [updateScrollState])

  function scrollPage(direction: -1 | 1) {
    const viewport = viewportRef.current
    if (!viewport) return
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const page = Math.max(1, viewport.clientWidth - 48)
    const end = viewport.scrollWidth - viewport.clientWidth
    const target = viewport.scrollLeft + direction * page
    const left = target < 48 ? 0 : target > end - 48 ? end : target
    viewport.scrollTo({
      left,
      behavior: reducedMotion ? 'instant' : 'smooth',
    })
    if (reducedMotion) updateScrollState()
  }

  function scrollFromKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    event.currentTarget.scrollBy({
      left: event.key === 'ArrowLeft' ? -24 : 24,
      behavior: 'instant',
    })
    updateScrollState()
  }

  function revealFocusedShortcut(event: FocusEvent<HTMLDivElement>) {
    if (!restoringFocus.current && event.target instanceof HTMLButtonElement) {
      event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }

  return {
    viewportRef,
    buttonsRef,
    previousRef,
    moreRef,
    canScrollBack,
    canScrollForward,
    scrollPage,
    scrollFromKeyboard,
    revealFocusedShortcut,
  }
}
