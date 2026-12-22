import { skillCopy } from '../masteries/skill-details'
import { useEffect, useRef } from 'react'
import { cn } from '@/shared/lib/cn'
import { resolveGameImage } from '@/shared/lib/game-images'
import type { Character } from '@/shared/lib/character'
import { ActivityOverlay } from '../feedback/activity-overlay'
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
  onItems,
}: {
  combat: ReturnType<typeof useCombat>
  player: Character
  onItems: () => void
}) {
  const { encounter, battle, result, busy, reward, settling } = combat
  const heading = useRef<HTMLElement>(null)
  const showBattle = Boolean(battle && (result || battle.phase === 'fighting'))
  useEffect(() => {
    if (showBattle) heading.current?.focus()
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
  const hasSkills = Boolean(battle.skills?.length)
  return (
    <section
      ref={heading}
      tabIndex={-1}
      aria-label={`Batalha contra ${enemy.name}`}
      className={cn(
        'combat-screen fixed inset-0 z-[9] overflow-y-auto bg-[var(--background)]',
        hasSkills && 'combat-screen-with-skills',
      )}
    >
      <div
        className={cn(
          'mx-auto flex max-w-2xl flex-col px-[var(--container-padding)] pt-[max(1.5rem,env(safe-area-inset-top))]',
          hasSkills ? 'gap-2 sm:gap-4' : 'gap-4',
        )}
      >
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
          {!result && battle.mastery?.marked && (
            <Text as="p" variant="body-sm">
              Marcado · próximo ataque +20%
            </Text>
          )}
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
            onItems={onItems}
            onSkill={(skillId) => void combat.act({ action: 'skill', skillId })}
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
    </section>
  )
}
