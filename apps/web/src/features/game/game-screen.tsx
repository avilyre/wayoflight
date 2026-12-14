import { useRef, useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { InventorySheet } from './inventory-sheet'
import { ItemDetailSheet, type ItemFeedback } from './item-detail-sheet'
import type { Character, ItemAction } from '@/shared/lib/character'
import { PlayerNavbar } from './player-navbar'

type Sheet = 'inventory' | 'settings'

export function GameScreen({
  player: initialPlayer,
  mutateInventory,
  recoverInventory,
  onMenu,
  onLogout,
  logoutBusy,
  logoutError,
}: {
  player: Character
  mutateInventory: (
    action: ItemAction,
    player: Character,
    id: string,
    quantity?: number,
  ) => Promise<{ character: Character }>
  recoverInventory: (
    error: unknown,
  ) => Promise<{ feedback: ItemFeedback; character?: Character | null }>
  onMenu: () => void
  onLogout: () => void
  logoutBusy: boolean
  logoutError?: { message: string; code: string }
}) {
  const [activeSheet, setActiveSheet] = useState<Sheet | null>(null)
  const [player, setPlayer] = useState(initialPlayer)
  const [selected, setSelected] = useState<string | null>(null)
  const [pending, setPending] = useState<ItemAction | null>(null)
  const [error, setError] = useState<ItemFeedback | null>(null)
  const inFlight = useRef(false)
  const entry = [
    ...player.inventory,
    player.equipment.weapon,
    player.equipment.armor,
  ].find((item) => item?.id === selected)

  const close = () => setActiveSheet(null)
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
      setPlayer(character)
      if (
        action === 'equip' ||
        action === 'unequip' ||
        !character.inventory.some((item) => item.id === entry.id)
      )
        selectItem(null)
      return true
    } catch (failure) {
      const { feedback, character } = await recoverInventory(failure)
      if (character) setPlayer(character)
      setError(feedback)
      return false
    } finally {
      inFlight.current = false
      setPending(null)
    }
  }

  return (
    <>
      <main className="min-h-svh">
        <h1 className="sr-only">Jogo</h1>
      </main>
      <PlayerNavbar
        player={player}
        onInventory={() => setActiveSheet('inventory')}
        onSettings={() => setActiveSheet('settings')}
      />
      <InventorySheet
        open={activeSheet === 'inventory'}
        player={player}
        onClose={close}
        onSelect={selectItem}
      />
      {entry && activeSheet === 'inventory' && (
        <ItemDetailSheet
          key={entry.id}
          entry={entry}
          player={player}
          onClose={() => selectItem(null)}
          onAction={act}
          pending={pending}
          error={error}
        />
      )}
      <BottomSheet
        open={activeSheet === 'settings'}
        title="Configurações"
        onClose={close}
        dismissDisabled={logoutBusy}
        icon={
          <img
            src={getGameImage('interface', 'settings')}
            alt=""
            className="size-10"
          />
        }
      >
        <div className="flex flex-col gap-3 p-4">
          <Button
            variant="outline"
            size="lg"
            onClick={onMenu}
            disabled={logoutBusy}
          >
            Menu principal
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={onLogout}
            loading={logoutBusy}
            loadingLabel="Saindo"
          >
            Sair
          </Button>
          {logoutError && (
            <p
              role="alert"
              className="text-center text-sm text-[var(--text-primary)]"
            >
              {logoutError.message}{' '}
              <span className="text-[var(--gold-primary)]">
                {logoutError.code}
              </span>
            </p>
          )}
        </div>
      </BottomSheet>
    </>
  )
}
