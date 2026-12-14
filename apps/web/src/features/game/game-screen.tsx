import { useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { InventorySheet, type InventoryCharacter } from './inventory-sheet'
import { PlayerNavbar } from './player-navbar'

type Sheet = 'inventory' | 'settings'

export function GameScreen({
  player,
  onMenu,
  onLogout,
  logoutBusy,
  logoutError,
}: {
  player: InventoryCharacter
  onMenu: () => void
  onLogout: () => void
  logoutBusy: boolean
  logoutError?: { message: string; code: string }
}) {
  const [activeSheet, setActiveSheet] = useState<Sheet | null>(null)
  const close = () => setActiveSheet(null)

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
      />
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
