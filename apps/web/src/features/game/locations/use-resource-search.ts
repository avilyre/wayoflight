import { useEffect, useRef, useState } from 'react'

export function useResourceSearch(total: number) {
  const [visibleCount, setVisibleCount] = useState<number>()
  const resultsRef = useRef<HTMLUListElement>(null)
  const searching = visibleCount !== undefined && visibleCount < total

  useEffect(() => {
    if (!searching) return
    const timer = window.setTimeout(
      () => setVisibleCount(visibleCount + 1),
      1000,
    )
    return () => window.clearTimeout(timer)
  }, [searching, visibleCount])

  function search() {
    if (visibleCount) {
      resultsRef.current?.scrollTo({ top: 0 })
      return
    }
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    setVisibleCount(reduced ? total : 0)
  }

  return { visibleCount, searching, resultsRef, search }
}
