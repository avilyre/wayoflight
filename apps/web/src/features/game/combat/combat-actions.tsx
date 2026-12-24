import { useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import type { Skill, SkillId } from '@/shared/lib/mastery'
import { IconOverlay } from '@/shared/ui/icon-overlay'
import { ListEntry } from '@/shared/ui/list-entry'
import { formatTurns, skillCopy } from '../masteries/skill-copy'
import { SkillDetailSheet, SkillIcon } from '../masteries/skill-details'
import type { Battle } from './combat-api'
import { useSkillPress } from './use-skill-press'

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
  const press = useSkillPress({ unavailable, onUse, onDetails })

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
      onClick={press.onClick}
      buttonProps={{
        ...press.buttonProps,
        'data-skill-available': !unavailable,
        'aria-disabled': !ready || undefined,
        'aria-label': status ? `${name} · ${status}` : name,
        'aria-keyshortcuts': 'Shift+Enter',
      }}
    />
  )
}
