import { useEffect, useRef, useState } from 'react'
import type { Battle, CombatResponse } from './combat-api'
import {
  combatImpacts,
  impactDuration,
  type ImpactBatch,
} from './combat-impacts'

const defaultVictorySettleMs = 600

export function useCombatImpacts(onPlayerDamage?: () => void) {
  const lastImpact = useRef<string>(undefined)
  const [impact, setImpact] = useState<ImpactBatch>()
  const [settling, setSettling] = useState<{ id: string; delay: number }>()

  useEffect(() => {
    if (!impact) return
    const timer = window.setTimeout(
      () => setImpact(undefined),
      impactDuration(impact.impacts),
    )
    return () => window.clearTimeout(timer)
  }, [impact])

  useEffect(() => {
    if (!settling) return
    const timer = window.setTimeout(
      () => setSettling(undefined),
      settling.delay,
    )
    return () => window.clearTimeout(timer)
  }, [settling])

  function reset() {
    setImpact(undefined)
    setSettling(undefined)
  }

  function applyResponse(
    response: CombatResponse,
    battleId: string | undefined,
    contextBattle?: Battle,
  ) {
    const event = response.result
      ? response.result === 'fled'
        ? undefined
        : response.event
      : response.battle?.event
    const impactKey = `${battleId}:${response.battle?.revision ?? response.result}`
    let duration = 0
    if (
      (event || response.result === 'lost') &&
      lastImpact.current !== impactKey
    ) {
      lastImpact.current = impactKey
      const impacts = combatImpacts(
        event,
        contextBattle?.mastery?.family,
        contextBattle?.enemyId,
      )
      duration = impactDuration(impacts)
      if (impacts.length) setImpact({ id: impactKey, impacts })
      if (
        response.result === 'lost' ||
        (event?.kind === 'hit' && (event.amount ?? 0) > 0)
      )
        onPlayerDamage?.()
    }
    if (response.result !== 'won' && response.result !== 'lost') return
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const delay = reducedMotion
      ? 0
      : response.result === 'won'
        ? duration || defaultVictorySettleMs
        : duration
    setSettling(delay > 0 ? { id: impactKey, delay } : undefined)
  }

  return {
    impact,
    settling: Boolean(settling),
    reset,
    applyResponse,
  }
}
