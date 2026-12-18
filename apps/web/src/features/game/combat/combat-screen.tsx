import { useEffect, useRef, useState } from 'react'
import { getGameImage, resolveGameImage } from '@/shared/lib/game-images'
import type { Character } from '@/shared/lib/character'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'
import { CharacterPortrait } from '@/shared/ui/character-portrait'
import { ImageActionButton } from '@/shared/ui/image-action-button'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'
import { Panel } from '@/shared/ui/panel'
import { ResourceBar } from '../resource-bar'
import type { useCombat } from './use-combat'
import type { Actor, Battle } from './combat-api'
import './combat.css'

export const combatNumber = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 1,
})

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
  const last = battle.event
  const amount = combatNumber.format(last?.amount ?? 0)
  const message =
    result === 'won'
      ? 'Você venceu!'
      : result === 'lost'
        ? 'Você foi derrotado.'
        : result === 'fled'
          ? 'Você fugiu com sucesso.'
          : last?.kind === 'attack'
            ? `Você causou ${amount} de dano.`
            : last?.kind === 'hit'
              ? `${enemy.name} causou ${amount} de dano.`
              : last?.kind === 'fleeFailed'
                ? 'A tentativa de fuga falhou.'
                : last?.kind === 'consume'
                  ? last.amount
                    ? `Você recuperou ${amount} de vida.`
                    : 'Você usou um item.'
                  : battle.canAct
                    ? 'Sua vez de agir.'
                    : 'Aguardando iniciativa…'

  return (
    <section
      ref={heading}
      tabIndex={-1}
      aria-label={`Batalha contra ${enemy.name}`}
      className="combat-screen fixed inset-0 z-[9] overflow-y-auto bg-[var(--background)]"
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-3 p-3 sm:p-5">
        <div className="relative grid h-44 shrink-0 place-items-center overflow-hidden rounded-[var(--rounded-lg)] bg-[var(--panel-muted)] sm:h-56">
          <img
            src={scene}
            alt=""
            className="absolute inset-0 size-full object-cover opacity-70"
          />
          <img
            key={result ?? battle.revision}
            src={image}
            alt=""
            className="combat-enemy relative size-32 object-contain sm:size-40"
            data-motion={result === 'won' ? 'defeat' : (last?.kind ?? 'idle')}
          />
          {!result && last?.kind === 'hit' && (
            <span
              key={battle.revision}
              aria-hidden="true"
              className="combat-flash pointer-events-none absolute inset-0 bg-[var(--danger)]"
            />
          )}
        </div>
        <Panel className="space-y-2 p-3">
          <Text as="h1" tabIndex={-1} variant="headline-md">
            {enemy.name}
          </Text>
          <ResourceBar
            resource="health"
            label={`Vida de ${enemy.name}`}
            value={result === 'won' ? 0 : battle.hp}
            max={enemy.hp}
          />
        </Panel>
        {!result && (
          <Initiative battle={battle} player={player} enemyImage={image} />
        )}
        <Panel className="p-3">
          <Text as="h2" variant="label-mono" tone="tertiary">
            Atributos do inimigo
          </Text>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
            {(
              [
                ['ATQ', enemy.strength],
                ['DEF', enemy.defense],
                ['VEL', enemy.speed],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className="rounded-[var(--rounded)] bg-[var(--panel-muted)] p-1.5 text-sm"
              >
                <dt>{label}</dt>
                <dd>{combatNumber.format(value)}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <p
          aria-live="polite"
          className="min-h-6 text-center text-sm text-[var(--text-secondary)]"
        >
          {message}
        </p>
        {!result ? (
          <div className="flex justify-center gap-3 text-center text-xs">
            <div>
              <ImageActionButton
                label="Atacar"
                image={getGameImage('interface', 'attack')}
                disabled={!ready}
                onClick={() => void combat.act({ action: 'attack' })}
              />
              <p>Atacar</p>
            </div>
            <div>
              <ImageActionButton
                label={`Fugir, ${Math.round(battle.chance)}% de chance`}
                image={getGameImage('interface', 'escape')}
                disabled={!ready}
                onClick={() => void combat.act({ action: 'flee' })}
              />
              <p>Fugir {Math.round(battle.chance)}%</p>
            </div>
            {[1, 2].map((index) => (
              <span
                key={index}
                aria-hidden="true"
                className="size-12 rounded-full border border-[var(--border)] bg-[var(--panel-muted)] opacity-50"
              />
            ))}
          </div>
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

function Initiative({
  battle,
  player,
  enemyImage,
}: {
  battle: Battle
  player: Character
  enemyImage?: string
}) {
  const [sample, setSample] = useState({ battle, time: battle.now })
  useEffect(() => {
    const started = performance.now()
    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)')
    let frame: number
    function advance() {
      const time = Math.min(
        battle.initiative.readyAt,
        battle.now + performance.now() - started,
      )
      setSample({ battle, time })
      if (motion.matches && time < battle.initiative.readyAt)
        frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [battle])
  const { startedAt, readyAt, from, to } = battle.initiative
  const time = sample.battle === battle ? sample.time : battle.now
  const fraction = Math.min(
    1,
    Math.max(0, (time - startedAt) / Math.max(1, readyAt - startedAt)),
  )
  const position = (actor: Actor) =>
    `${100 * (from[actor] + fraction * (to[actor] - from[actor]))}%`
  return (
    <Panel className="px-4 py-3" aria-label="Iniciativa">
      <div aria-hidden="true" className="relative mx-4 h-9">
        <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--border)]" />
        <span
          style={{ left: position('player') }}
          className="absolute top-0 z-10 size-8 -translate-x-1/2"
        >
          <CharacterPortrait
            modelId={player.modelId}
            name={player.name}
            className="size-full"
          />
        </span>
        <span
          style={{ left: position('enemy') }}
          className="absolute top-2 grid size-7 -translate-x-1/2 place-items-center rounded-full border border-[var(--border)] bg-[var(--panel-muted)]"
        >
          <img src={enemyImage} alt="" className="size-5 object-contain" />
        </span>
      </div>
      <div className="flex justify-between text-xs text-[var(--text-secondary)]">
        <span>Início</span>
        <span>Ação</span>
      </div>
    </Panel>
  )
}
