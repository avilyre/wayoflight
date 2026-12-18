import { GameFeedbackProvider } from './feedback/game-feedback'
import { useState, type ReactNode } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { InventorySheet } from './inventory-sheet'
import { ItemDetailSheet } from './item-detail-sheet'
import type { Character } from '@/shared/lib/character'
import { useInventory, type InventoryOperations } from './use-inventory'
import {
  GatheringPlayerContext,
  type GatheringPlayer,
} from './locations/gathering-player'
import { PlayerNavbar } from './player-navbar'

type Sheet = 'inventory' | 'settings'

export function GameScreen(props: Parameters<typeof GameContent>[0]) {
  return (
    <GameFeedbackProvider key={props.player.id}>
      <GameContent {...props} />
    </GameFeedbackProvider>
  )
}

function GameContent({
  player: initialPlayer,
  content,
  mutateInventory,
  recoverInventory,
  reconcileGathering,
  onMenu,
  onLogout,
  logoutBusy,
  logoutError,
}: InventoryOperations & {
  player: Character
  content?: ReactNode
  reconcileGathering?: GatheringPlayer['reconcile']
  onMenu: () => void
  onLogout: () => void
  logoutBusy: boolean
  logoutError?: { message: string; code: string }
}) {
  const [activeSheet, setActiveSheet] = useState<Sheet | null>(null)
  const { player, applyCharacter, entry, selectItem, act, pending, error } =
    useInventory(initialPlayer, { mutateInventory, recoverInventory })
  const close = () => setActiveSheet(null)

  return (
    <>
      <GatheringPlayerContext.Provider
        value={{ player, applyCharacter, reconcile: reconcileGathering }}
      >
        <main className="min-h-svh">{content}</main>
      </GatheringPlayerContext.Provider>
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
