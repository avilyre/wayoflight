import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { Character } from '@/shared/lib/character'
import type { Encounter } from './combat-context'
import { useGameEffects } from '../effects/game-effects'
import { useGameFeedback } from '../feedback/game-feedback'
import {
  gameCommand,
  GameCommandError,
  type Battle,
  type CombatResponse,
  type Reward,
} from './combat-api'

export function reportGameCommand(error: unknown) {
  const code = error instanceof GameCommandError ? error.code : 'COM-06'
  const messages: Record<string, string> = {
    'INV-08': 'A mochila está cheia.',
    'INV-13': 'Ação indisponível durante a batalha.',
    'INV-06': 'Sua vida já está cheia.',
    'INV-11': 'Nível máximo atingido.',
    'COM-08': 'Não foi possível conectar ao servidor.',
    'COM-03': 'A batalha foi encerrada.',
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
  | { action: 'use'; entryId: string; quantity: number }

export function useCombat(
  player: Character,
  applyCharacter: (player: Character) => void,
  onDefeat: () => void,
  closeCombatSheets: () => void,
  onSessionExpired: () => void,
) {
  const [pageId] = useState(() => crypto.randomUUID())
  const [encounter, setEncounter] = useState<Encounter>()
  const [battle, setBattle] = useState<Battle>()
  const [result, setResult] = useState<CombatResponse['result']>()
  const [reward, setReward] = useState<Reward | null>(null)
  const [busy, setBusy] = useState(false)
  const [settling, setSettling] = useState(false)
  const operation = useRef(false)
  const abandoned = useRef<string | undefined>(undefined)
  const active = useRef<string | undefined>(undefined)
  const pendingVictory = useRef<{ before: Character; after: Character } | null>(
    null,
  )
  const feedback = useGameFeedback()
  const play = useGameEffects()
  const lastDamage = useRef<string>(undefined)
  const returnFocus = useRef<HTMLElement>(undefined)
  const [ready, setReady] = useState(false)

  const abort = useCallback(
    (battleId: string) =>
      gameCommand('combat/abort', { pageId, battleId }, true).catch(
        () => undefined,
      ),
    [pageId],
  )

  function dismiss(restoreFocus = true) {
    if (restoreFocus) returnFocus.current = encounter?.trigger
    setEncounter(undefined)
    setBattle(undefined)
    setResult(undefined)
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
    const snapshot = response.battle
    const damageKey =
      response.result === 'lost'
        ? `${active.current}:lost`
        : snapshot?.event?.kind === 'hit' && (snapshot.event.amount ?? 0) > 0
          ? `${snapshot.id}:${snapshot.revision}`
          : undefined
    if (damageKey && lastDamage.current !== damageKey) {
      lastDamage.current = damageKey
      play?.('damage')
    }
    if (response.battle) setBattle(response.battle)
    if (!response.result) return
    active.current = undefined
    if (response.result === 'fled') {
      dismiss()
      return
    }
    setResult(response.result)
    if (response.result === 'won' && response.reward) {
      if (response.character.level > player.level)
        pendingVictory.current = { before: player, after: response.character }
      setSettling(true)
      setReward(response.reward)
    }
  }

  const failed = (error: unknown, interrupted: boolean) => {
    const code = reportGameCommand(error)
    if (code === 'AUTH-06') onSessionExpired()
    if (
      interrupted &&
      ['COM-03', 'COM-08', 'COM-06', 'AUTH-06'].includes(code)
    ) {
      const id = active.current
      active.current = undefined
      if (id) {
        abandoned.current = id
        void reconcileAbandoned()
      }
      dismiss()
    }
  }

  const latest = useRef({
    applyCharacter,
    receive,
    failed,
    dismiss,
    revision: player.inventoryRevision,
  })
  useEffect(() => {
    latest.current = {
      applyCharacter,
      receive,
      failed,
      dismiss,
      revision: player.inventoryRevision,
    }
  })

  const reconcileAbandoned = useCallback(async () => {
    const id = abandoned.current
    if (!id) return
    try {
      await gameCommand('combat/abort', { pageId, battleId: id })
      const response = await gameCommand('rewards')
      if (abandoned.current !== id || active.current) return
      abandoned.current = undefined
      latest.current.applyCharacter(response.character)
      setReward(response.reward ?? null)
    } catch {
      // A later online event or fresh page entry will reconcile with the API.
    }
  }, [pageId])

  useEffect(() => {
    let cancelled = false
    void gameCommand('combat/enter', { pageId })
      .then(() => gameCommand('rewards'))
      .then((response) => {
        if (cancelled) return
        if (response.character.inventoryRevision > latest.current.revision)
          latest.current.applyCharacter(response.character)
        setReward(response.reward ?? null)
        setReady(true)
      })
      .catch((error) => {
        if (!cancelled) {
          latest.current.failed(error, false)
          setReady(true)
        }
      })
    const abandon = () => {
      if (active.current) void abort(active.current)
    }
    const offline = () => {
      if (!active.current) return
      abandoned.current = active.current
      abandon()
      active.current = undefined
      latest.current.dismiss()
    }
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        offline()
        online()
      }
    }
    window.addEventListener('pagehide', abandon)
    window.addEventListener('pageshow', restore)
    const online = () => {
      void reconcileAbandoned()
    }
    window.addEventListener('offline', offline)
    window.addEventListener('online', online)
    return () => {
      cancelled = true
      abandon()
      active.current = undefined
      window.removeEventListener('pagehide', abandon)
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', online)
    }
  }, [pageId, abort, reconcileAbandoned])

  useEffect(() => {
    if (!battle || result || !active.current) return
    const id = active.current
    let cancelled = false
    const tick = async () => {
      if (cancelled || active.current !== id) return
      if (operation.current) {
        timer = window.setTimeout(() => void tick(), 100)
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
        if (!cancelled && active.current === id)
          latest.current.failed(error, true)
      } finally {
        operation.current = false
      }
    }
    let timer = window.setTimeout(() => void tick(), battle.nextInMs)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [battle, pageId, result])

  const wonId = result === 'won' ? reward?.id : undefined
  useEffect(() => {
    if (!wonId) return
    const timer = window.setTimeout(
      () => setSettling(false),
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600,
    )
    return () => window.clearTimeout(timer)
  }, [wonId])

  async function start(next: Encounter) {
    if (!ready || active.current || operation.current || reward) return
    const id = crypto.randomUUID()
    active.current = id
    operation.current = true
    returnFocus.current = undefined
    setEncounter(next)
    setBattle(undefined)
    setResult(undefined)
    try {
      const response = await gameCommand('combat/start', {
        pageId,
        battleId: id,
        characterId: player.id,
        revision: player.inventoryRevision,
        locationId: next.locationId,
        enemyId: next.enemyId,
      })
      if (active.current === id) receive(response)
      else void abort(id)
    } catch (error) {
      if (active.current === id) {
        active.current = undefined
        returnFocus.current = next.trigger
        setEncounter(undefined)
        failed(error, false)
        void abort(id)
      }
    } finally {
      operation.current = false
    }
  }

  async function act(action: Action) {
    if (!battle?.canAct || operation.current || !active.current) return false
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
      failed(error, true)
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

  function updateRewards(response: CombatResponse) {
    applyCharacter(response.character)
    setReward(response.reward ?? null)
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
    settling,
    busy,
    start,
    act,
    finish,
    updateRewards,
  }
}
