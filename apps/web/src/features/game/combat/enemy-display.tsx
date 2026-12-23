import { CombatImpactLayer } from './combat-impact-layer'
import type { ImpactBatch } from './combat-impacts'
import { useLayoutEffect, useRef } from 'react'
import type { Battle, CombatResponse } from './combat-api'

const attackEasing = 'cubic-bezier(0.2, 0.8, 0.3, 1)'
const attackFrames: Keyframe[] = [
  { transform: 'translateY(0) scale(1)', offset: 0 },
  { transform: 'translateY(-8px) scale(.9)', offset: 0.2 },
  { transform: 'translateY(24px) scale(1.4)', offset: 0.48 },
  { transform: 'translateY(24px) scale(1.4)', offset: 0.58 },
  { transform: 'translateY(6px) scale(1.08)', offset: 0.78 },
  { transform: 'translateY(0) scale(1)', offset: 1 },
].map((frame) => ({ ...frame, easing: attackEasing }))
const hitFrames: Keyframe[] = [
  { transform: 'translate(0, 0) scale(1)' },
  { transform: 'translate(-12px, -10px) scale(.86)' },
  { transform: 'translate(10px, -6px) scale(.9)' },
  { transform: 'translate(-6px, -3px) scale(.95)' },
  { transform: 'translate(3px, 0) scale(1.02)' },
  { transform: 'translate(0, 0) scale(1)' },
].map((frame) => ({ ...frame, easing: 'ease-out' }))
const impactFrames: Keyframe[] = [
  { filter: 'brightness(1)', offset: 0 },
  { filter: 'brightness(2)', offset: 0.25 },
  { filter: 'brightness(1.3)', offset: 0.65 },
  { filter: 'brightness(1)', offset: 1 },
].map((frame) => ({ ...frame, easing: 'ease-out' }))
const defeatFrames: Keyframe[] = [
  { opacity: 1, transform: 'scaleX(1)' },
  { opacity: 0, transform: 'scaleX(1.5)' },
]

export function EnemyDisplay({
  scene,
  image,
  battle,
  result,
  impact,
}: {
  scene?: string
  image?: string
  battle: Battle
  result?: CombatResponse['result']
  impact?: ImpactBatch
}) {
  const breathing = useRef<HTMLDivElement>(null)
  const movement = useRef<HTMLDivElement>(null)
  const flash = useRef<HTMLDivElement>(null)
  const animations = useRef<Animation[]>([])
  const kind =
    battle.event?.kind === 'skill' && battle.event.amount
      ? 'attack'
      : battle.event?.kind
  const revision = battle.revision

  useLayoutEffect(() => {
    const layer = breathing.current!
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const cancel = () => {
      for (const animation of animations.current) animation.cancel()
      animations.current = []
      delete layer.dataset.moving
    }
    preference.addEventListener('change', cancel)
    return () => {
      preference.removeEventListener('change', cancel)
      cancel()
    }
  }, [])

  useLayoutEffect(() => {
    // The API names attacks from the player's perspective.
    const motion =
      result === 'won'
        ? 'defeat'
        : result === 'lost' || kind === 'hit'
          ? 'attack'
          : kind === 'attack'
            ? 'hit'
            : undefined
    if (
      !motion ||
      result === 'fled' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return

    const layer = breathing.current!
    for (const animation of animations.current) animation.cancel()
    layer.dataset.moving = motion
    const move = movement.current!.animate(
      motion === 'attack'
        ? attackFrames
        : motion === 'hit'
          ? hitFrames
          : defeatFrames,
      {
        duration: motion === 'hit' ? 400 : 600,
        easing: motion === 'defeat' ? 'ease-out' : 'linear',
        fill: motion === 'defeat' ? 'forwards' : 'none',
      },
    )
    animations.current =
      motion === 'hit'
        ? [
            move,
            flash.current!.animate(impactFrames, {
              duration: 400,
            }),
          ]
        : [move]
    move.onfinish = () => {
      if (animations.current[0] !== move) return
      delete layer.dataset.moving
      if (motion !== 'defeat') animations.current = []
    }
  }, [kind, result, revision])

  return (
    <div className="combat-enemy-stage relative flex shrink-0 items-center justify-center overflow-hidden bg-[var(--panel-muted)] shadow-inner">
      <img
        src={scene}
        alt=""
        className="absolute inset-0 size-full object-cover opacity-70"
      />
      <div className="absolute inset-0 bg-black/10" />
      <div className="relative">
        <div
          ref={breathing}
          className="combat-enemy-breathing relative"
          data-defeated={result === 'won'}
        >
          <div ref={movement}>
            <div ref={flash}>
              <img
                src={image}
                alt=""
                className="combat-enemy block size-32 object-contain drop-shadow-md sm:size-40"
                draggable={false}
              />
            </div>
            {result !== 'won' && (
              <CombatImpactLayer batch={impact} target="enemy" />
            )}
          </div>
        </div>
        {result === 'won' && (
          <CombatImpactLayer batch={impact} target="enemy" />
        )}
      </div>
    </div>
  )
}
