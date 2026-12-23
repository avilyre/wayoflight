import { CombatImpactLayer } from './combat-impact-layer'
import type { ImpactBatch } from './combat-impacts'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import type { Character } from '@/shared/lib/character'
import { CharacterPortrait } from '@/shared/ui/character-portrait'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'
import type { Actor, Battle } from './combat-api'

const avatarFrame =
  'absolute top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[var(--border)] bg-[var(--background)] p-0.5 shadow-[var(--shadow-soft)]'

export function InitiativeTimeline({
  battle,
  player,
  enemyImage,
  impact,
}: {
  battle: Battle
  player: Character
  enemyImage?: string
  impact?: ImpactBatch
}) {
  const [sample, setSample] = useState({ battle, time: battle.now })
  useEffect(() => {
    const started = performance.now()
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame: number
    function advance() {
      const time = Math.min(
        battle.initiative.readyAt,
        battle.now + performance.now() - started,
      )
      setSample({ battle, time })
      if (!preference.matches && time < battle.initiative.readyAt)
        frame = requestAnimationFrame(advance)
    }
    function resume() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(advance)
    }
    resume()
    preference.addEventListener('change', resume)
    return () => {
      cancelAnimationFrame(frame)
      preference.removeEventListener('change', resume)
    }
  }, [battle])
  const { startedAt, readyAt, from, to } = battle.initiative
  const time = sample.battle === battle ? sample.time : battle.now
  const fraction = Math.min(
    1,
    Math.max(0, (time - startedAt) / Math.max(1, readyAt - startedAt)),
  )
  const position = (actor: Actor) =>
    `${100 * (from[actor] + fraction * (to[actor] - from[actor]))}%`
  const protection = battle.mastery?.protection
  const effect =
    protection === 'counterattack'
      ? 'counterattack'
      : protection === 'defensive_stance'
        ? 'defense'
        : battle.mastery?.strengthened
          ? 'strengthened'
          : undefined
  return (
    <Panel
      padded={false}
      className="grid min-h-7 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 rounded-full px-3"
      aria-label="Iniciativa"
    >
      <Text variant="label-mono" tone="tertiary" className="text-[9px]">
        início
      </Text>
      <div aria-hidden="true" className="relative mx-5 h-0.5">
        <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-[var(--border)]" />
        <span className="absolute left-0 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[var(--border)]" />
        <span className="absolute right-0 top-1/2 size-2 translate-x-1/2 -translate-y-1/2 rotate-45 bg-[var(--border)]" />
        <span
          style={{ left: position('player') }}
          data-combat-effect={effect}
          className={cn(avatarFrame, 'z-20')}
        >
          <CharacterPortrait
            modelId={player.modelId}
            name={player.name}
            className="size-full border-0"
          />
          <CombatImpactLayer batch={impact} target="initiative" />
        </span>
        <span
          style={{ left: position('enemy') }}
          className={cn(avatarFrame, 'z-10')}
        >
          <span className="grid size-full place-items-center rounded-full bg-[var(--panel-background)]">
            <img src={enemyImage} alt="" className="size-6 object-contain" />
          </span>
        </span>
      </div>
      <Text variant="label-mono" tone="tertiary" className="text-[9px]">
        ação
      </Text>
    </Panel>
  )
}
