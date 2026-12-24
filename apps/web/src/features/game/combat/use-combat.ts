import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { Character } from '@/shared/lib/character'
import type { SkillId } from '@/shared/lib/mastery'
import { useGameEffects } from '../effects/game-effects'
import { useGameFeedback } from '../feedback/game-feedback'
import {
  gameCommand,
  GameCommandError,
  isUncertainGameCommand,
  type OpenChestCommand,
  type RewardResponse,
  type StartCommand,
  type Battle,
  type CombatResponse,
  type Reward,
} from './combat-api'
import type { Encounter } from './combat-context'
import {
  combatImpacts,
  impactDuration,
  type ImpactBatch,
} from './combat-impacts'

function reportGameCommand(error: unknown) {
  const code = error instanceof GameCommandError ? error.code : 'COM-06'
  const messages: Record<string, string> = {
    'INV-08': 'A mochila está cheia.',
    'INV-13': 'Ação indisponível durante a batalha.',
    'INV-06': 'Sua vida já está cheia.',
    'INV-11': 'Nível máximo atingido.',
    'COM-08': 'Não foi possível conectar ao servidor.',
    'COM-03': 'A batalha foi encerrada.',
    'COM-09': 'Esta habilidade está indisponível.',
    'COM-05': 'Já existe uma batalha ou recompensa pendente.',
    'AUTH-06': 'Sessão expirada. Entre novamente.',
  }
  toast.error(messages[code] ?? 'Não foi possível concluir a ação.', {
    description: code,
    id: code,
    toasterId: 'gathering',
  })
  return code
}

type Action =
  | { action: 'attack' | 'flee' }
  | { action: 'skill'; skillId: SkillId }
  | { action: 'use'; entryId: string; quantity: number }

type EncounterState =
  | { encounter: Encounter; battle?: undefined; result?: undefined }
  | { encounter: Encounter; battle: Battle; result?: 'won' | 'lost' }

type PrepareRecovery = () => Promise<unknown>
type Recovery = { prepare?: PrepareRecovery; initial?: boolean }

export function useCombat(
  player: Character,
  applyCharacter: (player: Character) => void,
  onDefeat: () => void,
  closeCombatSheets: () => void,
  onSessionExpired: () => void,
) {
  const [pageId] = useState(() => crypto.randomUUID())
  const [state, setState] = useState<EncounterState>()
  const { encounter, battle, result } = state ?? {}
  const [reward, setReward] = useState<Reward | null>(null)
  const [busy, setBusy] = useState(false)
  const [needsSync, setNeedsSync] = useState(false)
  const [settling, setSettling] = useState<{ id: string; delay: number }>()
  const operation = useRef(false)
  const recovery = useRef<Recovery>(undefined)
  const recovering = useRef<Recovery>(undefined)
  const starting = useRef<StartCommand>(undefined)
  const active = useRef<string | undefined>(undefined)
  const pendingVictory = useRef<{ before: Character; after: Character } | null>(
    null,
  )
  const feedback = useGameFeedback()
  const play = useGameEffects()
  const lastImpact = useRef<string>(undefined)
  const [impact, setImpact] = useState<ImpactBatch>()
  const returnFocus = useRef<HTMLElement>(undefined)
  const [readiness, setReadiness] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  )

  const abort = useCallback(
    (battleId: string) =>
      gameCommand('combat/abort', { pageId, battleId }, true).catch(
        () => undefined,
      ),
    [pageId],
  )

  function dismiss(restoreFocus = true) {
    if (restoreFocus) returnFocus.current = encounter?.trigger
    setState(undefined)
    setImpact(undefined)
    setSettling(undefined)
    setNeedsSync(false)
    closeCombatSheets()
  }

  useEffect(() => {
    if (encounter || !returnFocus.current) return
    const frame = requestAnimationFrame(() => {
      const trigger = returnFocus.current
      returnFocus.current = undefined
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [encounter])

  // Keep timers and network callbacks bound to the current encounter.
  const receive = (response: CombatResponse) => {
    applyCharacter(response.character)
    setNeedsSync(false)
    const snapshot = response.battle
    const event = response.result
      ? response.result === 'fled'
        ? undefined
        : response.event
      : snapshot?.event
    const impactKey = `${snapshot?.id ?? active.current ?? battle?.id}:${snapshot?.revision ?? response.result}`
    let duration = 0
    if (
      (event || response.result === 'lost') &&
      lastImpact.current !== impactKey
    ) {
      lastImpact.current = impactKey
      const impacts = combatImpacts(
        event,
        (snapshot ?? battle)?.mastery?.family,
        (snapshot ?? battle)?.enemyId,
      )
      duration = impactDuration(impacts)
      if (impacts.length) setImpact({ id: impactKey, impacts })
      if (
        response.result === 'lost' ||
        (event?.kind === 'hit' && (event.amount ?? 0) > 0)
      )
        play?.('damage')
    }
    if (!response.result) {
      const battle = response.battle
      setState((current) => current && { encounter: current.encounter, battle })
      return
    }
    active.current = undefined
    if (response.result === 'fled') {
      dismiss()
      return
    }
    const result = response.result
    setState((current) =>
      current?.battle
        ? {
            ...current,
            result,
            battle: {
              ...current.battle,
              event: response.event,
            },
          }
        : current,
    )
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (response.result === 'won') {
      if (response.character.level > player.level)
        pendingVictory.current = { before: player, after: response.character }
      const delay = reducedMotion ? 0 : duration || 600
      setSettling(delay > 0 ? { id: impactKey, delay } : undefined)
      setReward(response.reward)
    } else if (response.result === 'lost') {
      const delay = reducedMotion ? 0 : duration
      setSettling(delay > 0 ? { id: impactKey, delay } : undefined)
    }
  }

  function reportError(error: unknown) {
    const code = reportGameCommand(error)
    if (code === 'AUTH-06') onSessionExpired()
    return code
  }

  function interrupted(error: unknown) {
    const code = reportError(error)
    if (isUncertainGameCommand(code) || code === 'COM-04') {
      setNeedsSync(true)
      return
    }
    if (code === 'COM-03' || code === 'AUTH-06') {
      const id = active.current
      active.current = undefined
      dismiss()
      if (id && code !== 'AUTH-06') recoverBattle(id)
    }
  }

  const latest = useRef({
    applyCharacter,
    receive,
    interrupted,
    dismiss,
    reportError,
    revision: player.inventoryRevision,
  })
  useEffect(() => {
    latest.current = {
      applyCharacter,
      receive,
      interrupted,
      dismiss,
      reportError,
      revision: player.inventoryRevision,
    }
  })

  const retry = useCallback(async () => {
    const pending = recovery.current
    if (!pending || recovering.current === pending) return
    recovering.current = pending
    setReadiness('loading')
    try {
      await pending.prepare?.()
      pending.prepare = undefined
      if (recovery.current !== pending) return
      const response = await gameCommand('rewards')
      if (recovery.current !== pending) return
      recovery.current = undefined
      if (
        !pending.initial ||
        response.character.inventoryRevision > latest.current.revision
      ) {
        latest.current.applyCharacter(response.character)
      }
      setReward(response.reward)
      setReadiness('ready')
    } catch (error) {
      if (recovery.current !== pending) return
      latest.current.reportError(error)
      setReadiness('failed')
    } finally {
      if (recovering.current === pending) recovering.current = undefined
    }
  }, [])

  const recover = useCallback(
    (pending: Recovery = {}) => {
      recovery.current = pending
      if (navigator.onLine) void retry()
      else setReadiness('failed')
    },
    [retry],
  )

  const replay = useCallback(async (send: PrepareRecovery) => {
    try {
      await send()
    } catch (error) {
      const code = error instanceof GameCommandError ? error.code : 'COM-08'
      if (isUncertainGameCommand(code) || code === 'AUTH-06') throw error
      if (code !== 'INV-03') latest.current.reportError(error)
    }
  }, [])

  const recoverBattle = useCallback(
    (battleId: string, start?: StartCommand) => {
      recover({
        prepare: async () => {
          // Resolve the original start before aborting, using the same battle ID.
          if (start) await replay(() => gameCommand('combat/start', start))
          await gameCommand('combat/abort', { pageId, battleId })
        },
      })
    },
    [pageId, recover, replay],
  )

  useEffect(() => {
    recover({
      initial: true,
      prepare: () => gameCommand('combat/enter', { pageId }),
    })
    const abandon = () => {
      if (active.current) void abort(active.current)
    }
    const offline = () => {
      if (active.current) setNeedsSync(true)
    }
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        offline()
        void retry()
      }
    }
    const online = () => void retry()
    window.addEventListener('pagehide', abandon)
    window.addEventListener('pageshow', restore)
    window.addEventListener('offline', offline)
    window.addEventListener('online', online)
    return () => {
      recovery.current = undefined
      abandon()
      active.current = undefined
      window.removeEventListener('pagehide', abandon)
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', online)
    }
  }, [pageId, abort, recover, retry])

  useEffect(() => {
    if (!battle || result || !active.current) return
    const id = active.current
    let cancelled = false
    const tick = async () => {
      if (cancelled || active.current !== id) return
      if (!navigator.onLine || operation.current) {
        timer = window.setTimeout(
          () => void tick(),
          navigator.onLine ? 100 : 1000,
        )
        return
      }
      operation.current = true
      try {
        const response = await gameCommand('combat/sync', {
          pageId,
          battleId: id,
        })
        if (!cancelled && active.current === id)
          latest.current.receive(response)
      } catch (error) {
        if (!cancelled && active.current === id) {
          latest.current.interrupted(error)
          if (active.current === id)
            timer = window.setTimeout(() => void tick(), 1000)
        }
      } finally {
        operation.current = false
      }
    }
    let timer = window.setTimeout(
      () => void tick(),
      needsSync ? 0 : battle.nextInMs,
    )
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [battle, needsSync, pageId, result])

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

  async function start(next: Encounter) {
    if (recovery.current || active.current || operation.current || reward)
      return
    const id = crypto.randomUUID()
    const command = {
      pageId,
      battleId: id,
      characterId: player.id,
      revision: player.inventoryRevision,
      locationId: next.locationId,
      enemyId: next.enemyId,
    }
    starting.current = command
    active.current = id
    operation.current = true
    returnFocus.current = undefined
    setImpact(undefined)
    setSettling(undefined)
    setState({ encounter: next })
    try {
      const response = await gameCommand('combat/start', command)
      if (active.current === id) receive(response)
      else void abort(id)
    } catch (error) {
      if (active.current === id) {
        active.current = undefined
        returnFocus.current = next.trigger
        setState(undefined)
        const code = reportError(error)
        if (isUncertainGameCommand(code)) recoverBattle(id, command)
        else if (code === 'INV-03' || code === 'COM-05') recover()
      }
    } finally {
      starting.current = undefined
      operation.current = false
    }
  }

  async function openChest(command: OpenChestCommand) {
    if (recovery.current || active.current || operation.current || reward)
      return false
    operation.current = true
    try {
      updateRewards(await gameCommand('inventory/open', command))
      return true
    } catch (error) {
      const code = reportError(error)
      if (isUncertainGameCommand(code)) {
        recover({
          prepare: () => replay(() => gameCommand('inventory/open', command)),
        })
        return true
      }
      if (code === 'INV-03' || code === 'REW-03') recover()
      return false
    } finally {
      operation.current = false
    }
  }

  async function act(action: Action) {
    if (!battle?.canAct || needsSync || operation.current || !active.current)
      return false
    const id = active.current
    operation.current = true
    setBusy(true)
    try {
      const response = await gameCommand('combat/action', {
        pageId,
        battleId: id,
        revision: battle.revision,
        ...action,
      })
      if (active.current !== id) return false
      receive(response)
      if (action.action === 'use') {
        const item = player.inventory.find(({ id }) => id === action.entryId)
        if (
          item &&
          'healing' in item &&
          response.character.currentHp > player.currentHp
        )
          play?.('heal')
        if (response.character.level > player.level)
          feedback?.showLevelUp(player, response.character)
      }
      return true
    } catch (error) {
      if (active.current === id) interrupted(error)
      return false
    } finally {
      operation.current = false
      setBusy(false)
    }
  }

  function finish() {
    dismiss(result !== 'lost')
    if (result === 'lost') onDefeat()
  }

  function updateRewards(response: RewardResponse) {
    applyCharacter(response.character)
    setReward(response.reward ?? null)
    if (!response.reward && reward?.mastery) {
      const { family, unlocked, upgraded } = reward.mastery
      const skills =
        response.character.masteries?.find(
          (mastery) => mastery.family === family,
        )?.skills ?? []
      feedback?.showSkillUpdate(
        'unlocked',
        skills.filter(({ id }) => unlocked.includes(id)),
      )
      feedback?.showSkillUpdate(
        'upgraded',
        skills.filter(({ id }) => upgraded.includes(id)),
      )
    }
    if (!response.reward && pendingVictory.current) {
      const { before, after } = pendingVictory.current
      pendingVictory.current = null
      feedback?.showLevelUp(before, after)
    }
  }

  return {
    encounter,
    battle,
    result,
    reward,
    impact,
    settling: Boolean(settling),
    busy: busy || needsSync,
    start,
    act,
    finish,
    updateRewards,
    openChest,
    reportError,
    readiness,
    retry,
  }
}
