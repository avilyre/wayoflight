import { Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import type { Skill, SkillId } from '@/shared/lib/mastery'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'
import {
  formatTurns,
  SkillDetailSheet,
  SkillIcon,
  skillCopy,
} from '../masteries/skill-details'
import type { Battle } from './combat-api'

const frame =
  'relative grid size-14 place-items-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--panel-muted)] p-0'

export function CombatActions({
  ready,
  chance,
  skills = [],
  masteryLevel,
  onAttack,
  onFlee,
  onSkill,
}: {
  ready: boolean
  chance: number
  skills?: Battle['skills']
  masteryLevel: number
  onAttack: () => void
  onFlee: () => void
  onSkill: (id: SkillId) => void
}) {
  const [detail, setDetail] = useState<Skill | null>(null)
  const fleeCaption = `Chance: ${Math.round(chance)}%`
  const actions = [
    {
      label: 'Atacar',
      caption: 'Atacar',
      icon: 'attack',
      variant: 'solid',
      run: onAttack,
    },
    {
      label: `Fugir — ${fleeCaption}`,
      caption: `Fugir · ${fleeCaption}`,
      icon: 'escape',
      variant: 'outline',
      run: onFlee,
    },
  ] as const

  return (
    <div className="mx-auto w-full max-w-sm space-y-2">
      <div className="flex justify-center gap-4">
        {actions.map(({ label, caption, icon, variant, run }) => (
          <div
            key={icon}
            className="flex flex-col items-center gap-1 text-center"
          >
            <Button
              variant={variant}
              className={frame}
              aria-label={label}
              disabled={!ready}
              onClick={run}
            >
              <img
                src={getGameImage('interface', icon)}
                className="size-11 object-contain"
                alt=""
                draggable={false}
              />
            </Button>
            <Text
              variant="body-sm"
              className="text-xs leading-tight"
              aria-hidden="true"
            >
              {caption}
            </Text>
          </div>
        ))}
      </div>
      {skills.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {skills.map((skill) => (
            <CombatSkill
              key={skill.id}
              skill={skill}
              ready={ready}
              locked={masteryLevel < skill.level}
              onUse={() => onSkill(skill.id)}
              onDetails={() => setDetail(skill)}
            />
          ))}
        </div>
      )}
      {detail && (
        <SkillDetailSheet
          skill={detail}
          level={masteryLevel}
          showUnlock={false}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  )
}

function CombatSkill({
  skill,
  ready,
  locked,
  onUse,
  onDetails,
}: {
  skill: NonNullable<Battle['skills']>[number]
  ready: boolean
  locked: boolean
  onUse: () => void
  onDetails: () => void
}) {
  const name = skillCopy[skill.id].name
  const status = locked
    ? 'Bloqueada'
    : skill.remaining
      ? `Recarga de ${formatTurns(skill.remaining)}`
      : skill.available
        ? ''
        : 'Defesa preparada'
  const unavailable = !ready || !skill.available
  const timer = useRef<number>(undefined)
  const origin = useRef<{ x: number; y: number; id: number }>(undefined)
  const suppressClick = useRef(false)

  function clearPress() {
    window.clearTimeout(timer.current)
    origin.current = undefined
  }

  useEffect(() => clearPress, [])

  return (
    <div className="flex min-w-0 flex-col items-center gap-1 text-center">
      <Button
        variant="outline"
        className={`${frame} select-none`}
        aria-label={status ? `${name} · ${status}` : name}
        aria-keyshortcuts="Shift+Enter"
        data-skill-available={!unavailable}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return
          clearPress()
          suppressClick.current = false
          origin.current = {
            x: event.clientX,
            y: event.clientY,
            id: event.pointerId,
          }
          event.currentTarget.setPointerCapture(event.pointerId)
          timer.current = window.setTimeout(() => {
            suppressClick.current = true
            clearPress()
            onDetails()
          }, 500)
        }}
        onPointerMove={(event) => {
          const start = origin.current
          if (
            start?.id === event.pointerId &&
            Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10
          ) {
            suppressClick.current = true
            clearPress()
          }
        }}
        onPointerUp={clearPress}
        onPointerCancel={() => {
          suppressClick.current = true
          clearPress()
        }}
        onLostPointerCapture={clearPress}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.shiftKey && event.key === 'Enter') {
            event.preventDefault()
            if (!event.repeat) onDetails()
          }
        }}
        onClick={(event) => {
          if (!unavailable && (event.detail === 0 || !suppressClick.current))
            onUse()
        }}
      >
        <SkillIcon id={skill.id} className="size-full object-contain" />
        {status && (
          <span
            aria-hidden="true"
            className="absolute inset-0 grid place-items-center bg-[var(--background)]/80 text-[var(--text-primary)]"
          >
            {skill.remaining || <Lock size={16} />}
          </span>
        )}
      </Button>
      <Text variant="body-sm" className="text-xs leading-tight">
        {name}
      </Text>
      {status && !locked && (
        <Text
          variant="body-sm"
          className="text-xs leading-tight"
          tone="secondary"
        >
          {status}
        </Text>
      )}
    </div>
  )
}
