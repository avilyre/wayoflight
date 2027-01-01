import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useGameFeedback } from '../feedback/game-feedback'
import type { GamePlayer } from '../game-player'
import {
  buyMarketListing,
  createMarketListing,
  readMarketListings,
  readMyStore,
  removeMarketListing,
  reportMarketError,
  type MarketListing,
} from './market-api'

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
      const code = reportMarketError(error)
      if (code === 'AUTH-06') {
        void recovery.current.reconcile?.(code)
        return false
      }
      if (['INV-03', 'INV-08', 'CHAR-10'].includes(code)) {
        const snapshot = await recovery.current.reconcile?.(code)
        if (snapshot) applyCharacter(snapshot)
      }
      if (['MKT-05', 'MKT-06', 'INV-03', 'CHAR-10'].includes(code)) {
        reload()
      }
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
      setListings((current) => [result.listing, ...(current ?? [])])
      onSuccess()
      toast.success('Item colocado à venda.', { toasterId: 'gathering' })
      return true
    } catch (error) {
      const code = reportMarketError(error)
      if (code === 'AUTH-06') {
        void recovery.current.reconcile?.(code)
        return false
      }
      if (['INV-02', 'INV-03', 'INV-04', 'CHAR-10'].includes(code)) {
        const snapshot = await recovery.current.reconcile?.(code)
        if (snapshot) applyCharacter(snapshot)
      }
      if (['MKT-04', 'INV-03', 'CHAR-10'].includes(code)) {
        reload()
      }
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
      const code = reportMarketError(error)
      if (code === 'AUTH-06') {
        void recovery.current.reconcile?.(code)
        return false
      }
      if (['INV-03', 'INV-08', 'CHAR-10'].includes(code)) {
        const snapshot = await recovery.current.reconcile?.(code)
        if (snapshot) applyCharacter(snapshot)
      }
      if (['MKT-05', 'INV-03', 'CHAR-10'].includes(code)) {
        reload()
      }
      return false
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return { listings, maxListings, loadError, reload, pending, sell, remove }
}
