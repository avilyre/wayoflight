import { useCallback, useEffect, useRef, useState } from 'react'
import { MailRequestError, readCityStatus, type CityStatus } from './mail-api'

const defaultCityStatus: CityStatus = {
  mail: { hasUnread: false },
}

export function useCityStatus(
  initialStatus: CityStatus | null | undefined,
  characterId?: string,
  reconcile?: (code: string) => Promise<unknown>,
) {
  const [status, setStatus] = useState<CityStatus>(
    initialStatus ?? defaultCityStatus,
  )
  const reconcileRef = useRef(reconcile)
  const needsInitialFetch = useRef(initialStatus === undefined)

  useEffect(() => {
    reconcileRef.current = reconcile
  }, [reconcile])

  useEffect(() => {
    if (initialStatus) {
      needsInitialFetch.current = false
      setStatus(initialStatus)
    }
  }, [initialStatus])

  const updateStatus = useCallback((next: CityStatus) => {
    setStatus(next)
  }, [])

  useEffect(() => {
    if (!characterId) return
    const controller = new AbortController()
    let refreshing = false

    async function refresh() {
      if (refreshing) return
      refreshing = true
      try {
        const latest = await readCityStatus(controller.signal)
        if (!controller.signal.aborted) setStatus(latest)
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof MailRequestError && error.code === 'AUTH-06') {
          void reconcileRef.current?.('AUTH-06')
        }
      } finally {
        refreshing = false
      }
    }

    function refreshOnReturn() {
      if (document.visibilityState === 'visible') void refresh()
    }

    if (needsInitialFetch.current) {
      needsInitialFetch.current = false
      void refresh()
    }
    document.addEventListener('visibilitychange', refreshOnReturn)
    window.addEventListener('online', refreshOnReturn)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', refreshOnReturn)
      window.removeEventListener('online', refreshOnReturn)
    }
  }, [characterId])

  return { status, updateStatus }
}
