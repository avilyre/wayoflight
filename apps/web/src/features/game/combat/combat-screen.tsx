import { skillCopy } from '../masteries/skill-details'
import { useEffect, useRef } from 'react'
import { resolveGameImage } from '@/shared/lib/game-images'
import type { Character } from '@/shared/lib/character'
import { ActivityOverlay } from '../feedback/activity-overlay'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'
import { healthNumber, ResourceBar } from '../resource-bar'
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
  const scrollArea = useRef<HTMLDivElement>(null)
  const showBattle = Boolean(battle && (result || battle.phase === 'fighting'))
  useEffect(() => {
    if (showBattle) scrollArea.current?.focus()
  }, [showBattle])
  if (!encounter) return null
  const scene = resolveGameImage(encounter.sceneImage)
  if (!showBattle || !battle) {
    return (
      <ActivityOverlay
        heading="Procurando batalha"
        image={scene}
        imageAlt={encounter.sceneName}
        statusLabel="Buscando inimigo"
      />
    )
  }
  const enemy = battle.enemy
  const image = resolveGameImage(enemy.image)
  const ready = battle.canAct && !busy && !result
  const health = result === 'won' ? 0 : battle.hp
  return (
    <section
      aria-label={`Batalha contra ${enemy.name}`}
      className="combat-screen fixed inset-0 z-[9] bg-[var(--panel-background)]"
    >
      <div
        ref={scrollArea}
        tabIndex={-1}
        className="combat-scroll h-full overflow-y-auto"
      >
        <div className="relative">
          <EnemyDisplay
            key={battle.id}
            scene={scene}
            image={image}
            battle={battle}
            result={result}
          />
          {!result && (
            <div className="absolute inset-x-0 top-[max(1rem,env(safe-area-inset-top))] mx-auto max-w-2xl px-[var(--container-padding)]">
              <InitiativeTimeline
                battle={battle}
                player={player}
                enemyImage={image}
              />
            </div>
          )}
        </div>
        <div className="combat-content relative -mt-4 rounded-t-[var(--rounded-2xl)] border-t border-[var(--border)] bg-[var(--panel-background)]">
          <div className="mx-auto max-w-2xl space-y-3 px-[var(--container-padding)] pt-3">
            <div className="flex items-baseline justify-between gap-2">
              <Text as="h1" tabIndex={-1} variant="headline-md">
                {enemy.name}
              </Text>
              <Text variant="body-sm" className="shrink-0 tabular-nums">
                {healthNumber.format(health)}/{healthNumber.format(enemy.hp)}
              </Text>
            </div>
            <ResourceBar
              resource="health"
              label={`Vida de ${enemy.name}`}
              value={health}
              max={enemy.hp}
              showValue={false}
              fillClassName="motion-safe:duration-500 motion-safe:ease-out"
            />
            <EnemyAttributes enemy={enemy} />
            {!result && battle.mastery?.marked && (
              <Text as="p" variant="body-sm">
                Marcado · próximo ataque +20%
              </Text>
            )}
            {!result &&
              (battle.mastery?.protection || battle.mastery?.strengthened) && (
                <Text as="p" variant="body-sm">
                  {battle.mastery.protection &&
                    `${skillCopy[battle.mastery.protection].name} preparada. `}
                  {battle.mastery.strengthened &&
                    'Próximo ataque básico fortalecido.'}
                </Text>
              )}
            {battle.event?.skillId && Boolean(battle.event.hits?.length) && (
              <Text as="p" variant="body-sm" aria-live="polite">
                {skillCopy[battle.event.skillId].name} ·{' '}
                {battle.event.hits
                  ?.map((hit) =>
                    new Intl.NumberFormat('pt-BR', {
                      maximumFractionDigits: 1,
                    }).format(hit),
                  )
                  .join(' + ')}{' '}
                de dano
              </Text>
            )}
            {!result ? (
              <CombatActions
                ready={ready}
                skills={battle.skills}
                masteryLevel={battle.mastery?.level ?? 1}
                onSkill={(skillId) =>
                  void combat.act({ action: 'skill', skillId })
                }
                chance={battle.chance}
                onAttack={() => void combat.act({ action: 'attack' })}
                onFlee={() => void combat.act({ action: 'flee' })}
              />
            ) : (
              !reward &&
              !settling && (
                <div className="flex flex-wrap justify-center gap-2">
                  {result === 'won' && (
                    <Button onClick={() => void combat.start(encounter)}>
                      Batalhar novamente
                    </Button>
                  )}
                  <Button
                    variant={result === 'won' ? 'solid' : 'outline'}
                    onClick={combat.finish}
                  >
                    {result === 'lost' ? 'Voltar aos arredores' : 'Continuar'}
                  </Button>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
