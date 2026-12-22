import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useGameFeedback } from '../feedback/game-feedback'
import type { GamePlayer } from '../game-player'
import {
  buildItem,
  CraftRequestError,
  readCrafting,
  type CraftCatalog,
  type CraftRecipe,
} from './crafting-api'

const messages: Record<string, string> = {
  'AUTH-06': 'Sessão expirada. Entre novamente.',
  'CHAR-10': 'Não foi possível conectar ao servidor.',
  'CRF-01': 'Quantidade inválida.',
  'CRF-02': 'Receita não encontrada.',
  'CRF-03': 'Materiais insuficientes.',
  'CRF-04': 'Resgate suas recompensas antes de construir.',
  'INV-03': 'O inventário mudou. Confira os requisitos.',
  'INV-08': 'A mochila está cheia.',
  'INV-13': 'Ação indisponível durante a batalha.',
}

function reportError(error: unknown) {
  const code = error instanceof CraftRequestError ? error.code : 'CRF-05'
  toast.error(
    messages[code] ?? 'Não foi possível concluir a solicitação de construção.',
    { description: code, toasterId: 'gathering' },
  )
  return code
}

export function useCrafting({ player, applyCharacter, reconcile }: GamePlayer) {
  const [catalog, setCatalog] = useState<CraftCatalog>()
  const [loadError, setLoadError] = useState(false)
  const [version, setVersion] = useState(0)
  const [constructing, setConstructing] = useState<CraftRecipe>()
  const operation = useRef<AbortController | null>(null)
  const feedback = useGameFeedback()
  const recovery = useRef({ reconcile, applyCharacter })
  const { id, inventoryRevision } = player

  useEffect(() => {
    recovery.current = { reconcile, applyCharacter }
  }, [reconcile, applyCharacter])

  useEffect(() => {
    const request = new AbortController()
    void readCrafting(request.signal)
      .then(async (result) => {
        if (request.signal.aborted) return
        if (
          result.characterId !== id ||
          result.revision !== inventoryRevision
        ) {
          const refreshed = await recovery.current.reconcile?.('INV-03')
          if (request.signal.aborted) return
          if (refreshed) recovery.current.applyCharacter(refreshed)
          if (!refreshed || refreshed.inventoryRevision === inventoryRevision)
            setLoadError(true)
          return
        }
        setCatalog(result)
        setLoadError(false)
      })
      .catch((error: unknown) => {
        if (request.signal.aborted) return
        setLoadError(true)
        const code = reportError(error)
        if (code === 'AUTH-06') void recovery.current.reconcile?.(code)
      })
    return () => request.abort()
  }, [id, inventoryRevision, version])

  useEffect(() => () => operation.current?.abort(), [])

  function reload() {
    setCatalog(undefined)
    setLoadError(false)
    setVersion((current) => current + 1)
  }

  const fresh =
    catalog?.characterId === id && catalog.revision === inventoryRevision

  async function craft(
    recipe: CraftRecipe,
    quantity: number,
    onSuccess: () => void,
    trigger: HTMLElement,
  ) {
    if (!fresh || operation.current) return
    const active = new AbortController()
    operation.current = active
    setConstructing(recipe)
    try {
      const result = await buildItem({
        characterId: id,
        revision: inventoryRevision,
        recipeId: recipe.id,
        quantity,
      })
      if (active.signal.aborted) return
      applyCharacter(result.character)
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 2000)
        active.signal.addEventListener(
          'abort',
          () => {
            window.clearTimeout(timer)
            resolve()
          },
          { once: true },
        )
      })
      if (active.signal.aborted) return
      onSuccess()
      feedback?.showItemsAcquired([result.acquired], trigger)
    } catch (error) {
      if (active.signal.aborted) return
      setConstructing(undefined)
      setCatalog(undefined)
      const code = reportError(error)
      const refreshCode = code === 'CRF-05' ? 'CHAR-10' : code
      const needsSnapshot = ['CHAR-10', 'INV-03', 'INV-08'].includes(
        refreshCode,
      )
      const snapshot = await reconcile?.(refreshCode)
      if (active.signal.aborted || code === 'AUTH-06') return
      if (needsSnapshot && !snapshot) setLoadError(true)
      else reload()
    } finally {
      operation.current = null
      if (!active.signal.aborted) setConstructing(undefined)
    }
  }

  return { catalog, fresh, loadError, reload, constructing, craft }
}
