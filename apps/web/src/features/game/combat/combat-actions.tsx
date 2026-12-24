import { useEffect, useRef, useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import type { Skill, SkillId } from '@/shared/lib/mastery'
import { IconOverlay } from '@/shared/ui/icon-overlay'
import { ListEntry } from '@/shared/ui/list-entry'
import {
  formatTurns,
  SkillDetailSheet,
  SkillIcon,
  skillCopy,
} from '../masteries/skill-details'
import type { Battle } from './combat-api'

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
    { title: 'Atacar', label: 'Atacar', icon: 'attack', run: onAttack },
    {
      title: fleeCaption,
      label: `Fugir — ${fleeCaption}`,
      icon: 'escape',
      run: onFlee,
    },
  ] as const

  return (
    <div className="space-y-2">
      {skills.length > 0 && (
        <ul aria-label="Habilidades" className="space-y-2">
          {skills.map((skill) => (
            <li key={skill.id}>
              <CombatSkill
                skill={skill}
                ready={ready}
                locked={masteryLevel < skill.level}
                onUse={() => onSkill(skill.id)}
                onDetails={() => setDetail(skill)}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2">
        {actions.map(({ title, label, icon, run }) => (
          <ListEntry
            key={icon}
            className="gap-2 pr-2"
            title={title}
            icon={
              <img
                src={getGameImage('interface', icon)}
                className="size-11 object-contain"
                alt=""
                draggable={false}
              />
            }
            buttonProps={{ 'aria-label': label, disabled: !ready }}
            onClick={run}
          />
        ))}
      </div>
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
  const coolingDown = !locked && skill.remaining > 0
  const status = locked
    ? 'Bloqueada'
    : coolingDown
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

  const availability = { 'data-skill-available': !unavailable }
  return (
    <ListEntry
      className="select-none"
      title={name}
      description={!locked && !coolingDown && status}
      locked={locked}
      icon={
        <>
          <SkillIcon
            id={skill.id}
            className="size-full rounded-full object-contain"
          />
          {coolingDown && (
            <IconOverlay>
              <span className="text-lg font-bold tabular-nums text-[var(--text-primary)]">
                {skill.remaining}
              </span>
            </IconOverlay>
          )}
        </>
      }
      onClick={(event) => {
        if (!unavailable && (event.detail === 0 || !suppressClick.current))
          onUse()
      }}
      buttonProps={{
        ...availability,
        'aria-disabled': !ready || undefined,
        'aria-label': status ? `${name} · ${status}` : name,
        'aria-keyshortcuts': 'Shift+Enter',
        onPointerDown: (event) => {
          if (!event.isPrimary || event.button !== 0) return
          clearPress()
          suppressClick.current = unavailable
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
        },
        onPointerMove: (event) => {
          const start = origin.current
          if (
            start?.id === event.pointerId &&
            Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10
          ) {
            suppressClick.current = true
            clearPress()
          }
        },
        onPointerUp: clearPress,
        onPointerCancel: () => {
          suppressClick.current = true
          clearPress()
        },
        onLostPointerCapture: clearPress,
        onContextMenu: (event) => event.preventDefault(),
        onKeyDown: (event) => {
          if (event.shiftKey && event.key === 'Enter') {
            event.preventDefault()
            if (!event.repeat) onDetails()
          }
        },
      }}
    />
  )
}
