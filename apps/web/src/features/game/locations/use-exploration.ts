import { useCallback, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  changeExploration,
  getExploration,
  LocationError,
  type ExplorationPosition,
} from './location-api'

export function useExploration(
  initial: ExplorationPosition,
  characterId?: string,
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
      toast.error('Não foi possível mudar de área.', { description: code })
      await refresh().catch(() => undefined)
      return false
    } finally {
      operation.current = false
      setPending(false)
    }
  }

  return { position, pending, move, refresh }
}
