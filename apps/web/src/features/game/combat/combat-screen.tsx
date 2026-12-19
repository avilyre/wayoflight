import { useEffect, useRef } from 'react'
import { resolveGameImage } from '@/shared/lib/game-images'
import type { Character } from '@/shared/lib/character'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'
import { Panel } from '@/shared/ui/panel'
import { ResourceBar } from '../resource-bar'
import type { useCombat } from './use-combat'
import { EnemyDisplay } from './enemy-display'
import { InitiativeTimeline } from './initiative-timeline'
import { EnemyAttributes } from './enemy-attributes'
import { CombatActions } from './combat-actions'
import './combat.css'

export function CombatScreen({
  combat,
  player,
}: {
  combat: ReturnType<typeof useCombat>
  player: Character
}) {
  const { encounter, battle, result, busy, reward, settling } = combat
  const heading = useRef<HTMLElement>(null)
  const fighting = battle?.phase === 'fighting'
  useEffect(() => {
    if (fighting) heading.current?.focus()
  }, [fighting])
  if (!encounter) return null
  const scene = resolveGameImage(encounter.location.image)
  if (!fighting) {
    return (
      <FeedbackOverlay
        heading="Procurando batalha"
        mode="temporary"
        closeLabel=""
        onClose={() => {}}
      >
        <div
          role="status"
          aria-label="Buscando inimigo"
          tabIndex={-1}
          autoFocus
        >
          <div className="relative mt-4 h-44 overflow-hidden rounded-[var(--rounded-lg)]">
            <img
              src={scene}
              alt={encounter.location.name}
              className="combat-search-image size-full object-cover"
            />
          </div>
          <div className="mt-5 flex justify-center gap-2.5" aria-hidden="true">
            <i className="combat-search-dot" />
            <i className="combat-search-dot" />
            <i className="combat-search-dot" />
          </div>
        </div>
      </FeedbackOverlay>
    )
  }
  const enemy = battle.enemy
  const image = resolveGameImage(enemy.image)
  const ready = battle.canAct && !busy && !result
  return (
    <section
      ref={heading}
      tabIndex={-1}
      aria-label={`Batalha contra ${enemy.name}`}
      className="combat-screen fixed inset-0 z-[9] overflow-y-auto bg-[var(--background)]"
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-4 px-[var(--container-padding)] pt-[max(1.5rem,env(safe-area-inset-top))]">
        <EnemyDisplay
          key={battle.id}
          scene={scene}
          image={image}
          battle={battle}
          result={result}
        />
        <Panel className="space-y-2 p-3">
          <Text as="h1" tabIndex={-1} variant="headline-md">
            {enemy.name}
          </Text>
          <ResourceBar
            resource="health"
            label={`Vida de ${enemy.name}`}
            value={result === 'won' ? 0 : battle.hp}
            max={enemy.hp}
            fillClassName="motion-safe:duration-500 motion-safe:ease-out"
          />
        </Panel>
        {!result && (
          <InitiativeTimeline
            battle={battle}
            player={player}
            enemyImage={image}
          />
        )}
        <EnemyAttributes enemy={enemy} />
        {!result ? (
          <CombatActions
            ready={ready}
            chance={battle.chance}
            onAttack={() => void combat.act({ action: 'attack' })}
            onFlee={() => void combat.act({ action: 'flee' })}
          />
        ) : (
          !reward &&
          !settling && (
            <div className="flex flex-wrap justify-center gap-2">
              {result === 'won' && (
                <Button
                  onClick={() =>
                    void combat.start(
                      encounter.location,
                      encounter.enemy,
                      encounter.trigger,
                    )
                  }
                >
                  Batalhar novamente
                </Button>
              )}
              <Button
                variant={result === 'won' ? 'outline' : 'solid'}
                onClick={combat.finish}
              >
                {result === 'lost' ? 'Voltar aos arredores' : 'Continuar'}
              </Button>
            </div>
          )
        )}
      </div>
    </section>
  )
}
