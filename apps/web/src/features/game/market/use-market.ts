import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useGameFeedback } from '../feedback/game-feedback'
import type { GamePlayer } from '../game-player'
import {
  buyMarketListing,
  createMarketListing,
  MarketRequestError,
  readMarketListings,
  readMyStore,
  removeMarketListing,
  type MarketListing,
} from './market-api'

const errorMessages: Record<string, string> = {
  'AUTH-06': 'Sessão expirada. Entre novamente.',
  'CHAR-10': 'Não foi possível conectar ao servidor.',
  'INV-02': 'Item não encontrado na mochila.',
  'INV-03': 'O inventário mudou. Tente novamente.',
  'INV-04': 'Quantidade insuficiente na mochila.',
  'INV-08': 'A mochila está cheia.',
  'INV-13': 'Ação indisponível durante a batalha.',
  'MKT-01': 'Solicitação inválida no mercado.',
  'MKT-02': 'Informe um preço entre 1 e 999.999 de ouro.',
  'MKT-03': 'Este item não pode ser colocado à venda.',
  'MKT-04': 'Você já atingiu o limite de 5 itens à venda.',
  'MKT-05': 'Este anúncio não está mais disponível.',
  'MKT-06': 'A quantidade solicitada não está mais disponível.',
  'MKT-07': 'Você não pode comprar o próprio anúncio.',
  'MKT-08': 'Ouro insuficiente para esta compra.',
  'MKT-09': 'Operação indisponível no momento.',
  'MKT-10': 'Resgate suas recompensas antes de usar o mercado.',
}

function reportMarketError(error: unknown) {
  const code = error instanceof MarketRequestError ? error.code : 'MKT-11'
  toast.error(
    errorMessages[code] ?? 'Não foi possível concluir a operação no mercado.',
    { description: code, toasterId: 'gathering' },
  )
  return code
}

async function handleMarketMutationError(
  error: unknown,
  recovery: Pick<GamePlayer, 'reconcile' | 'applyCharacter'>,
  reload: () => void,
  reconcileCodes: readonly string[],
  reloadCodes: readonly string[],
) {
  const code = reportMarketError(error)
  if (code === 'AUTH-06') {
    void recovery.reconcile?.(code)
    return
  }
  if (reconcileCodes.includes(code)) {
    const snapshot = await recovery.reconcile?.(code)
    if (snapshot) recovery.applyCharacter(snapshot)
  }
  if (reloadCodes.includes(code)) {
    reload()
  }
}

export function usePublicMarket({
  player,
  applyCharacter,
  reconcile,
}: GamePlayer) {
  const [listings, setListings] = useState<MarketListing[]>()
  const [loadError, setLoadError] = useState(false)
  const [version, setVersion] = useState(0)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  const feedback = useGameFeedback()
  const recovery = useRef({ reconcile, applyCharacter })

  useEffect(() => {
    recovery.current = { reconcile, applyCharacter }
  }, [reconcile, applyCharacter])

  useEffect(() => {
    const request = new AbortController()
    void readMarketListings(request.signal)
      .then((result) => {
        if (request.signal.aborted) return
        setListings(result.listings)
        setLoadError(false)
      })
      .catch((error: unknown) => {
        if (request.signal.aborted) return
        setLoadError(true)
        const code = reportMarketError(error)
        if (code === 'AUTH-06') void recovery.current.reconcile?.(code)
      })
    return () => request.abort()
  }, [player.id, version])

  function reload() {
    setListings(undefined)
    setLoadError(false)
    setVersion((current) => current + 1)
  }

  async function buy(
    listing: MarketListing,
    quantity: number,
    onSuccess: () => void,
    trigger: HTMLElement,
  ) {
    if (inFlight.current) return false
    inFlight.current = true
    setPending(true)
    try {
      const result = await buyMarketListing(listing.id, {
        characterId: player.id,
        revision: player.inventoryRevision,
        quantity,
      })
      applyCharacter(result.character)
      setListings((current) => {
        if (!current) return current
        if (!result.listing)
          return current.filter((item) => item.id !== listing.id)
        return current.map((item) =>
          item.id === listing.id ? result.listing! : item,
        )
      })
      onSuccess()
      feedback?.showItemsAcquired([result.acquired], trigger)
      return true
    } catch (error) {
      await handleMarketMutationError(
        error,
        recovery.current,
        reload,
        ['INV-03', 'INV-08', 'CHAR-10'],
        ['MKT-05', 'MKT-06', 'INV-03', 'CHAR-10'],
      )
      return false
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return { listings, loadError, reload, pending, buy }
}

export function useMyStore({ player, applyCharacter, reconcile }: GamePlayer) {
  const [listings, setListings] = useState<MarketListing[]>()
  const [maxListings, setMaxListings] = useState(5)
  const [loadError, setLoadError] = useState(false)
  const [version, setVersion] = useState(0)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  const recovery = useRef({ reconcile, applyCharacter })

  useEffect(() => {
    recovery.current = { reconcile, applyCharacter }
  }, [reconcile, applyCharacter])

  useEffect(() => {
    const request = new AbortController()
    void readMyStore(request.signal)
      .then((result) => {
        if (request.signal.aborted) return
        setListings(result.listings)
        setMaxListings(result.maxListings)
        setLoadError(false)
      })
      .catch((error: unknown) => {
        if (request.signal.aborted) return
        setLoadError(true)
        const code = reportMarketError(error)
        if (code === 'AUTH-06') void recovery.current.reconcile?.(code)
      })
    return () => request.abort()
  }, [player.id, version])

  function reload() {
    setListings(undefined)
    setLoadError(false)
    setVersion((current) => current + 1)
  }

  async function sell(
    entryId: string,
    quantity: number,
    unitPrice: number,
    onSuccess: () => void,
  ) {
    if (inFlight.current) return false
    inFlight.current = true
    setPending(true)
    try {
      const result = await createMarketListing({
        characterId: player.id,
        revision: player.inventoryRevision,
        entryId,
        quantity,
        unitPrice,
      })
      applyCharacter(result.character)
      if (listings) {
        setListings((current) =>
          current ? [result.listing, ...current] : current,
        )
      } else {
        reload()
      }
      onSuccess()
      toast.success('Item colocado à venda.', { toasterId: 'gathering' })
      return true
    } catch (error) {
      await handleMarketMutationError(
        error,
        recovery.current,
        reload,
        ['INV-02', 'INV-03', 'INV-04', 'CHAR-10'],
        ['MKT-04', 'INV-03', 'CHAR-10'],
      )
      return false
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  async function remove(listingId: string, onSuccess: () => void) {
    if (inFlight.current) return false
    inFlight.current = true
    setPending(true)
    try {
      const result = await removeMarketListing(listingId, {
        characterId: player.id,
        revision: player.inventoryRevision,
      })
      applyCharacter(result.character)
      setListings((current) =>
        current ? current.filter((item) => item.id !== listingId) : current,
      )
      onSuccess()
      toast.success('Item devolvido ao inventário.', {
        toasterId: 'gathering',
      })
      return true
    } catch (error) {
      await handleMarketMutationError(
        error,
        recovery.current,
        reload,
        ['INV-03', 'INV-08', 'CHAR-10'],
        ['MKT-05', 'INV-03', 'CHAR-10'],
      )
      return false
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return { listings, maxListings, loadError, reload, pending, sell, remove }
}
