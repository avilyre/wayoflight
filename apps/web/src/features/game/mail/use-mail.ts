import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useGameFeedback } from '../feedback/game-feedback'
import type { GamePlayer } from '../game-player'
import {
  claimMail,
  MailRequestError,
  markMailRead,
  readMail,
  type CityStatus,
  type MailEntry,
} from './mail-api'

const messages: Record<string, string> = {
  'AUTH-06': 'Sessão expirada. Entre novamente.',
  'CHAR-10': 'Não foi possível conectar ao servidor.',
  'INV-03': 'O personagem mudou. Tente novamente.',
  'INV-08': 'A mochila está cheia.',
  'INV-13': 'Ação indisponível durante a batalha.',
  'MAIL-01': 'Solicitação de correio inválida.',
  'MAIL-02': 'Esta mensagem não está mais disponível.',
  'MAIL-03': 'Esta ação não está disponível para esta mensagem.',
  'MAIL-04': 'Não foi possível resgatar as recompensas agora.',
}

function reportError(error: unknown) {
  const code = error instanceof MailRequestError ? error.code : 'MAIL-05'
  toast.error(
    messages[code] ?? 'Não foi possível concluir a solicitação do correio.',
    { description: code },
  )
  return code
}

export function useMail(
  { player, applyCharacter, reconcile }: GamePlayer,
  onStatusChange?: (status: CityStatus) => void,
) {
  const [mails, setMails] = useState<MailEntry[]>()
  const [loadError, setLoadError] = useState(false)
  const [version, setVersion] = useState(0)
  const [pendingId, setPendingId] = useState<string>()
  const inFlight = useRef(false)
  const feedback = useGameFeedback()
  const callbacks = useRef({ reconcile, applyCharacter, onStatusChange })
  const { id, inventoryRevision } = player

  useEffect(() => {
    callbacks.current = { reconcile, applyCharacter, onStatusChange }
  }, [reconcile, applyCharacter, onStatusChange])

  useEffect(() => {
    const controller = new AbortController()
    void readMail(controller.signal)
      .then(async (result) => {
        if (controller.signal.aborted) return
        if (result.characterId !== id) {
          const refreshed = await callbacks.current.reconcile?.('INV-03')
          if (controller.signal.aborted) return
          if (refreshed) callbacks.current.applyCharacter(refreshed)
          setLoadError(true)
          return
        }
        setMails(result.mails)
        setLoadError(false)
        callbacks.current.onStatusChange?.(result.cityStatus)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setLoadError(true)
        const code = reportError(error)
        if (code === 'AUTH-06') void callbacks.current.reconcile?.(code)
      })
    return () => controller.abort()
  }, [id, version])

  function reload() {
    setMails(undefined)
    setLoadError(false)
    setVersion((current) => current + 1)
  }

  function replaceMail(updated: MailEntry) {
    setMails((current) =>
      current?.map((entry) => (entry.id === updated.id ? updated : entry)),
    )
  }

  async function markRead(mail: MailEntry, onSuccess: () => void) {
    if (inFlight.current || mail.read || mail.hasRewards) return
    inFlight.current = true
    setPendingId(mail.id)
    try {
      const result = await markMailRead(mail.id, id)
      replaceMail(result.mail)
      callbacks.current.onStatusChange?.(result.cityStatus)
      onSuccess()
    } catch (error) {
      const code = reportError(error)
      if (code === 'AUTH-06' || code === 'INV-03') {
        const refreshed = await callbacks.current.reconcile?.(code)
        if (refreshed) callbacks.current.applyCharacter(refreshed)
      }
      if (code === 'MAIL-02') {
        onSuccess()
        reload()
      }
    } finally {
      inFlight.current = false
      setPendingId(undefined)
    }
  }

  async function claim(
    mail: MailEntry,
    onSuccess: () => void,
    trigger?: HTMLElement,
  ) {
    if (inFlight.current || mail.claimed || !mail.hasRewards) return
    inFlight.current = true
    setPendingId(mail.id)
    try {
      const result = await claimMail(mail.id, id, inventoryRevision)
      callbacks.current.applyCharacter(result.character)
      replaceMail(result.mail)
      callbacks.current.onStatusChange?.(result.cityStatus)
      onSuccess()
      feedback?.showItemsAcquired(
        result.acquiredItems,
        trigger,
        result.acquiredGold,
      )
    } catch (error) {
      const code = reportError(error)
      if (
        code === 'AUTH-06' ||
        code === 'INV-03' ||
        code === 'CHAR-10' ||
        code === 'MAIL-05'
      ) {
        const refreshCode = code === 'MAIL-05' ? 'CHAR-10' : code
        const refreshed = await callbacks.current.reconcile?.(refreshCode)
        if (refreshed) callbacks.current.applyCharacter(refreshed)
        if (code === 'CHAR-10' || code === 'MAIL-05') reload()
      } else if (code === 'MAIL-02') {
        onSuccess()
        reload()
      }
    } finally {
      inFlight.current = false
      setPendingId(undefined)
    }
  }

  return {
    mails,
    loadError,
    reload,
    pendingId,
    markRead,
    claim,
  }
}
