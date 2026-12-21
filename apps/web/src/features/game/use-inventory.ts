import { useGameEffects } from './effects/game-effects'
import { useGameFeedback } from './feedback/game-feedback'
import { useRef, useState } from 'react'
import type { Character, ItemAction } from '@/shared/lib/character'

export interface ItemFeedback {
  message: string
  code: string
}

export interface InventoryOperations {
  mutateInventory: (
    action: ItemAction,
    player: Character,
    id: string,
    quantity?: number,
  ) => Promise<{ character: Character }>
  recoverInventory: (
    error: unknown,
  ) => Promise<{ feedback: ItemFeedback; character?: Character | null }>
}

export function useInventory(
  initialPlayer: Character,
  { mutateInventory, recoverInventory }: InventoryOperations,
) {
  const [player, setPlayer] = useState(initialPlayer)
  const feedback = useGameFeedback()
  const play = useGameEffects()
  const [selected, setSelected] = useState<string | null>(null)
  const [pending, setPending] = useState<ItemAction | null>(null)
  const [error, setError] = useState<ItemFeedback | null>(null)
  const inFlight = useRef(false)
  const entry = [
    ...player.inventory,
    player.equipment.weapon,
    player.equipment.armor,
  ].find((item) => item?.id === selected)

  function applyCharacter(next: Character) {
    setPlayer((current) => {
      if (current.id !== next.id) return current
      const latest =
        current.inventoryRevision <= next.inventoryRevision ? next : current
      const achievementsRevision = Math.max(
        current.achievementsRevision,
        next.achievementsRevision,
      )
      return latest.achievementsRevision === achievementsRevision
        ? latest
        : { ...latest, achievementsRevision }
    })
  }

  function selectItem(id: string | null) {
    setError(null)
    setSelected(id)
  }

  async function act(action: ItemAction, quantity?: number) {
    if (!entry || inFlight.current) return false
    inFlight.current = true
    setPending(action)
    setError(null)
    try {
      const { character } = await mutateInventory(
        action,
        player,
        entry.id,
        quantity,
      )
      applyCharacter(character)
      if (
        action === 'use' &&
        'healing' in entry &&
        character.currentHp > player.currentHp
      )
        play?.('heal')
      if (character.level > player.level)
        feedback?.showLevelUp(player, character)
      if (
        action === 'equip' ||
        action === 'unequip' ||
        !character.inventory.some((item) => item.id === entry.id)
      )
        selectItem(null)
      return true
    } catch (failure) {
      const { feedback, character } = await recoverInventory(failure)
      if (character) applyCharacter(character)
      setError(feedback)
      return false
    } finally {
      inFlight.current = false
      setPending(null)
    }
  }

  return {
    player,
    applyCharacter,
    entry,
    selectItem,
    act,
    pending,
    error,
  }
}
