import { useCallback, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  changeExploration,
  getExploration,
  LocationError,
  type ExplorationPosition,
} from './location-api'

const messages: Record<string, string> = {
  'AUTH-06': 'Sua sessão expirou. Entre novamente.',
  'EXP-01': 'Não foi possível validar o deslocamento.',
  'EXP-02': 'Sua posição mudou. Atualizando o local.',
  'EXP-03': 'Este caminho não está disponível no momento.',
  'EXP-04': 'Conclua a atividade atual antes de mudar de área.',
  'EXP-05': 'Não foi possível mudar de área.',
}

export function useExploration(
  initial: ExplorationPosition,
  characterId?: string,
  onSessionExpired?: () => void,
) {
  const [local, setLocal] = useState<{
    initial: ExplorationPosition
    position: ExplorationPosition
  }>()
  const position = local?.initial === initial ? local.position : initial
  const [pending, setPending] = useState(false)
  const operation = useRef(false)

  const refresh = useCallback(async () => {
    const current = await getExploration()
    setLocal({ initial, position: current })
  }, [initial])

  async function move(
    action: 'enter' | 'move' | 'exit',
    locationId: string,
    connectionId?: string,
  ) {
    if (operation.current || !characterId) return false
    operation.current = true
    setPending(true)
    try {
      setLocal({
        initial,
        position: await changeExploration(action, {
          characterId,
          revision: position.revision,
          locationId,
          areaId: position.areaId ?? undefined,
          connectionId,
        }),
      })
      return true
    } catch (error) {
      const code = error instanceof LocationError ? error.code : 'EXP-05'
      toast.error(messages[code] ?? messages['EXP-05'], { description: code })
      if (code === 'AUTH-06') {
        onSessionExpired?.()
        return false
      }
      await refresh().catch(() => undefined)
      return false
    } finally {
      operation.current = false
      setPending(false)
    }
  }

  return { position, pending, move, refresh }
}
