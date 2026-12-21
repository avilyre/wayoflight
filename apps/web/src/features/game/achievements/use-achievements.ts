import { useRef, useState } from 'react'
import { CharacterError } from '@/shared/lib/character-request'
import { toast } from 'sonner'
import {
  getAchievements,
  updateAchievements,
  type AchievementAction,
  type AchievementState,
} from './achievement-api'

const messages: Record<string, string> = {
  'ACH-01': 'Solicitação de conquistas inválida.',
  'ACH-02': 'Suas conquistas mudaram. Confira e tente novamente.',
  'ACH-03': 'Esta conquista não está disponível.',
  'ACH-04': 'Não foi possível atualizar suas conquistas.',
  'CHAR-10': 'Não foi possível conectar ao servidor.',
}

export function useAchievements(
  initial: AchievementState | undefined,
  onSessionExpired: () => void,
  onCharacterChanged: () => void,
) {
  const [confirmed, setConfirmed] = useState<AchievementState>()
  const [pending, setPending] = useState<string>()
  const inFlight = useRef(false)
  const state =
    confirmed && confirmed.revision >= (initial?.revision ?? 0)
      ? confirmed
      : initial

  async function act(action: AchievementAction) {
    if (!state || inFlight.current) return false
    inFlight.current = true
    setPending(
      action.action === 'acknowledge' ? 'acknowledge' : action.achievementId,
    )
    try {
      setConfirmed(await updateAchievements(state, action))
      return true
    } catch (error) {
      if (error instanceof CharacterError && error.code === 'AUTH-06') {
        onSessionExpired()
        return false
      }
      const code = error instanceof CharacterError ? error.code : 'ACH-04'
      toast.error(messages[code] ?? messages['ACH-04'], { description: code })
      try {
        const latest = await getAchievements()
        if (latest.characterId === state.characterId) setConfirmed(latest)
        else onCharacterChanged()
      } catch (recovery) {
        if (recovery instanceof CharacterError && recovery.code === 'AUTH-06')
          onSessionExpired()
        else if (
          recovery instanceof CharacterError &&
          recovery.code === 'ACH-02'
        )
          onCharacterChanged()
      }
      return false
    } finally {
      inFlight.current = false
      setPending(undefined)
    }
  }

  return { achievements: state?.achievements ?? [], pending, act }
}
