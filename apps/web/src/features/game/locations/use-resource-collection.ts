import { useContext, useEffect, useRef, useState } from 'react'
import type { AcquiredItem } from '../feedback/acquired-item'
import { useGameFeedback } from '../feedback/game-feedback'
import { GatheringError, gatheringApi } from './gathering-api'
import { showGatheringError } from './gathering-feedback'
import { GamePlayerContext } from '../game-player'

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    function complete() {
      window.clearTimeout(timer)
      signal.removeEventListener('abort', complete)
      resolve()
    }
    const timer = window.setTimeout(complete, ms)
    signal.addEventListener('abort', complete, { once: true })
  })
}

export function useResourceCollection(
  locationId: string,
  areaId: string,
  explorationRevision: number,
  resourceId: string,
  onClose: () => void,
  trigger: HTMLElement,
) {
  const feedback = useGameFeedback()
  const game = useContext(GamePlayerContext)
  const current = useRef<AbortController | null>(null)
  const cycle = useRef<{ ends: number; duration: number } | null>(null)
  const [status, setStatus] = useState<
    'idle' | 'starting' | 'collecting' | 'stopping'
  >('idle')
  const [count, setCount] = useState(0)
  const [progress, setProgress] = useState(0)
  useEffect(
    () => () => {
      current.current?.abort()
      current.current = null
    },
    [],
  )

  useEffect(() => {
    if (status !== 'collecting') return
    let frame = 0
    function render(now: number) {
      const active = cycle.current
      if (active)
        setProgress(
          Math.max(0, Math.min(1, 1 - (active.ends - now) / active.duration)),
        )
      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frame)
  }, [status])

  async function start(quantity: number) {
    if (!game || current.current) return
    const controller = new AbortController()
    current.current = controller
    const { signal } = controller
    setStatus('starting')
    setCount(0)
    setProgress(0)
    let gatheringId: string | undefined
    let completed = false
    let acquired: AcquiredItem | null = null

    try {
      const started = await gatheringApi.start({
        characterId: game.player.id,
        revision: game.player.inventoryRevision,
        locationId,
        areaId,
        explorationRevision,
        resourceId,
        quantity,
      })
      gatheringId = started.gatheringId
      if (signal.aborted) return
      setStatus('collecting')
      let nextInMs = started.durationMs
      for (
        let sequence = 1;
        sequence <= quantity && !signal.aborted;
        sequence++
      ) {
        cycle.current = {
          ends: performance.now() + nextInMs,
          duration: started.durationMs,
        }
        await wait(nextInMs, signal)
        if (signal.aborted) break
        let result
        try {
          result = await gatheringApi.collect(gatheringId, sequence)
        } catch (error) {
          if (!(error instanceof GatheringError)) throw error
          if (
            error.code === 'GAT-06' &&
            error.remainingMs !== undefined &&
            !signal.aborted
          )
            await wait(error.remainingMs, signal)
          else if (error.code !== 'GAT-09') throw error
          if (signal.aborted) break
          result = await gatheringApi.collect(gatheringId, sequence)
        }
        if (signal.aborted && signal.reason !== 'stop') break
        game.applyCharacter(result.character)
        setCount(result.collected)
        acquired = { ...result.acquired, quantity: result.collected }
        if (signal.aborted) break
        if (result.nextInMs === null) {
          completed = true
          break
        }
        nextInMs = result.nextInMs
      }
    } catch (error) {
      if (!signal.aborted) {
        const code = showGatheringError(error)
        const snapshot = await game.reconcile?.(code)
        if (snapshot) game.applyCharacter(snapshot)
      }
    } finally {
      if (gatheringId && !completed) {
        try {
          const result = await gatheringApi.stop(gatheringId)
          game.applyCharacter(result.character)
          acquired = result.acquired
        } catch (error) {
          if (signal.aborted && signal.reason === 'stop') {
            if (!(error instanceof GatheringError && error.code === 'GAT-05')) {
              const snapshot = await game.reconcile?.(showGatheringError(error))
              if (snapshot) game.applyCharacter(snapshot)
            }
          }
        }
      }
      if (current.current === controller) {
        current.current = null
        cycle.current = null
        setProgress(0)
        setCount(0)
        setStatus('idle')
        if (completed) onClose()
        if (acquired)
          feedback?.showItemsAcquired(
            [acquired],
            completed ? trigger : undefined,
          )
      }
    }
  }

  function stop() {
    setStatus('stopping')
    current.current?.abort('stop')
  }

  return { status, count, progress, start, stop }
}
