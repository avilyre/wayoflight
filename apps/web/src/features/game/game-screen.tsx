import type { Family } from '@/shared/lib/mastery'
import { MasterySheet } from './masteries/mastery-sheet'
import { gameCommand } from './combat/combat-api'
import {
  AchievementDialogs,
  type AchievementSheetSource,
} from './achievements/achievement-dialogs'
import type { AchievementState } from './achievements/achievement-api'
import { useAchievements } from './achievements/use-achievements'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'
import { GameEffectsProvider } from './effects/game-effects'
import { CombatContext } from './combat/combat-context'
import { CombatScreen } from './combat/combat-screen'
import { RewardOverlay } from './combat/reward-overlay'
import { useCombat } from './combat/use-combat'
import type { ItemAction } from '@/shared/lib/character'
import { GameFeedbackProvider, useGameFeedback } from './feedback/game-feedback'
import { useState, type ReactNode } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { InventorySheet } from './inventory-sheet'
import { ItemDetailSheet } from './item-detail-sheet'
import type { Character } from '@/shared/lib/character'
import { useInventory, type InventoryOperations } from './use-inventory'
import { GamePlayerContext, type GamePlayer } from './game-player'
import { PlayerNavbar } from './player-navbar'

type Sheet = 'inventory' | 'settings'

export function GameScreen(props: Parameters<typeof GameContent>[0]) {
  return (
    <GameEffectsProvider key={props.player.id}>
      <GameFeedbackProvider>
        <GameContent {...props} />
      </GameFeedbackProvider>
    </GameEffectsProvider>
  )
}

function GameContent({
  player: initialPlayer,
  achievementState,
  content,
  mutateInventory,
  recoverInventory,
  reconcileGathering,
  onMenu,
  onCombatExit,
  onSessionExpired,
  onLogout,
  logoutBusy,
  logoutError,
}: InventoryOperations & {
  player: Character
  achievementState?: AchievementState
  content?: ReactNode
  reconcileGathering?: GamePlayer['reconcile']
  onMenu: () => void
  onCombatExit: () => void
  onSessionExpired: () => void
  onLogout: () => void
  logoutBusy: boolean
  logoutError?: { message: string; code: string }
}) {
  const [achievementSource, setAchievementSource] =
    useState<AchievementSheetSource | null>(null)
  const feedback = useGameFeedback()
  const [activeSheet, setActiveSheet] = useState<Sheet | null>(null)
  const { player, applyCharacter, entry, selectItem, act, pending, error } =
    useInventory(initialPlayer, { mutateInventory, recoverInventory })
  const achievements = useAchievements(
    achievementState,
    player.achievementsRevision,
    onSessionExpired,
    onMenu,
  )
  const [locationVersion, setLocationVersion] = useState(0)
  const [opening, setOpening] = useState(false)
  const [masteryFamily, setMasteryFamily] = useState<Family | null>(null)
  const [seenMasteries, setSeenMasteries] = useState<
    Partial<Record<Family, number>>
  >({})
  const equippedFamily = player.equipment.weapon?.masteryFamily
  const masteries = player.masteries ?? []
  const close = () => {
    selectItem(null)
    setAchievementSource(null)
    setMasteryFamily(null)
    setActiveSheet(null)
  }
  const combat = useCombat(
    player,
    applyCharacter,
    () => {
      close()
      setLocationVersion((version) => version + 1)
      onCombatExit()
    },
    close,
    onSessionExpired,
  )
  const inCombat = Boolean(combat.encounter && !combat.result)
  const overlayActive = Boolean(combat.encounter)
  const openInventory = () => setActiveSheet('inventory')

  function viewMastery(family: Family) {
    setMasteryFamily(family)
    const mastery = masteries.find((entry) => entry.family === family)
    if (!mastery?.hasNew || (seenMasteries[family] ?? 0) >= mastery.level)
      return
    void gameCommand('combat/mastery-seen', {
      characterId: player.id,
      family,
      level: mastery.level,
    })
      .then(() => {
        setSeenMasteries((seen) => ({
          ...seen,
          [family]: Math.max(seen[family] ?? 0, mastery.level),
        }))
      })
      .catch(combat.reportError)
  }

  async function itemAction(action: ItemAction, quantity?: number) {
    if (!entry || opening) return false
    if (inCombat) {
      if (action !== 'use') return false
      if (
        !(await combat.act({
          action: 'use',
          entryId: entry.id,
          quantity: quantity ?? 1,
        }))
      )
        return false
      close()
      return true
    }
    if (combat.readiness !== 'ready') return false
    if (action !== 'open') return act(action, quantity)
    if (combat.reward) return false
    setOpening(true)
    try {
      const opened = await combat.openChest({
        rewardId: crypto.randomUUID(),
        characterId: player.id,
        revision: player.inventoryRevision,
        entryId: entry.id,
      })
      if (opened) close()
      return opened
    } finally {
      setOpening(false)
    }
  }

  return (
    <>
      <GamePlayerContext.Provider
        value={{
          player,
          applyCharacter,
          reconcile: reconcileGathering,
          openAchievements: () => setAchievementSource({ type: 'city' }),
        }}
      >
        <CombatContext.Provider
          value={{
            start: (encounter) => void combat.start(encounter),
            overlayActive,
          }}
        >
          <main
            key={locationVersion}
            inert={overlayActive}
            className="min-h-svh"
          >
            {content}
          </main>
        </CombatContext.Provider>
      </GamePlayerContext.Provider>
      <CombatScreen combat={combat} player={player} onItems={openInventory} />
      <PlayerNavbar
        player={player}
        onInventory={openInventory}
        inventoryDisabled={Boolean(
          combat.encounter &&
          (!combat.battle?.canAct || combat.result || combat.busy),
        )}
        onSettings={
          combat.encounter ? undefined : () => setActiveSheet('settings')
        }
      />
      {combat.reward && !combat.settling && (
        <RewardOverlay
          key={combat.reward.id}
          reward={combat.reward}
          onUpdate={combat.updateRewards}
          onError={combat.reportError}
          onInventory={openInventory}
        />
      )}
      <InventorySheet
        open={activeSheet === 'inventory'}
        achievements={achievements.achievements}
        onAchievements={(slot, achievementId) =>
          setAchievementSource({ type: 'inventory', slot, achievementId })
        }
        player={player}
        onMasteries={
          masteries.length
            ? () => viewMastery(equippedFamily ?? 'sword')
            : undefined
        }
        masteryNew={masteries.some(
          ({ family, hasNew, level }) =>
            hasNew && (seenMasteries[family] ?? 0) < level,
        )}
        onClose={close}
        onSelect={selectItem}
      />
      {masteryFamily && activeSheet === 'inventory' && (
        <MasterySheet
          masteries={masteries}
          equipped={equippedFamily}
          selected={masteryFamily}
          onSelect={viewMastery}
          onClose={() => setMasteryFamily(null)}
        />
      )}
      {entry && activeSheet === 'inventory' && (
        <ItemDetailSheet
          key={entry.id}
          entry={entry}
          player={player}
          onClose={() => selectItem(null)}
          onAction={itemAction}
          inCombat={inCombat}
          rewardsOpen={Boolean(combat.reward)}
          pending={opening ? 'open' : combat.busy ? 'use' : pending}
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
      <AchievementDialogs
        manager={achievements}
        source={achievementSource}
        onClose={() => setAchievementSource(null)}
        canNotify={
          !overlayActive &&
          !combat.reward &&
          !activeSheet &&
          !feedback?.hasFeedback &&
          combat.readiness === 'ready'
        }
      />
      {combat.readiness === 'failed' && (
        <FeedbackOverlay
          heading="Conexão com o jogo indisponível"
          mode="temporary"
          onClose={() => {}}
        >
          <Button className="mt-4" onClick={() => void combat.retry()}>
            Reconectar ao jogo
          </Button>
        </FeedbackOverlay>
      )}
    </>
  )
}
