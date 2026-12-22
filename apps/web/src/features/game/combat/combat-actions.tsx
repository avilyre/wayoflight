import { Lock } from 'lucide-react'
import { useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import type { SkillId } from '@/shared/lib/mastery'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'
import {
  formatTurns,
  SkillDetails,
  SkillIcon,
  skillCopy,
} from '../masteries/skill-details'
import type { Battle } from './combat-api'

const frame =
  'relative grid size-14 place-items-center overflow-hidden rounded-md border border-[var(--border)] bg-[var(--panel-muted)] p-0'

export function CombatActions({
  ready,
  chance,
  skills = [],
  masteryLevel,
  onAttack,
  onFlee,
  onItems,
  onSkill,
}: {
  ready: boolean
  chance: number
  skills?: Battle['skills']
  masteryLevel: number
  onAttack: () => void
  onFlee: () => void
  onItems: () => void
  onSkill: (id: SkillId) => void
}) {
  const [help, setHelp] = useState(false)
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
      label: 'Itens',
      caption: 'Itens',
      icon: 'backpack',
      variant: 'outline',
      run: onItems,
    },
    {
      label: `Fugir — ${fleeCaption}`,
      caption: fleeCaption,
      icon: 'escape',
      variant: 'outline',
      run: onFlee,
    },
  ] as const

  return (
    <div className="mx-auto w-full max-w-sm">
      <div className="grid grid-cols-3 gap-2">
        {skills.map((skill) => {
          const name = skillCopy[skill.id].name
          const status =
            masteryLevel < skill.level
              ? `Nível ${skill.level}`
              : skill.remaining
                ? `Recarga de ${formatTurns(skill.remaining)}`
                : skill.available
                  ? ''
                  : 'Defesa preparada'
          return (
            <div
              key={skill.id}
              className="flex min-w-0 flex-col items-center gap-1 text-center"
            >
              <Button
                variant="outline"
                className={frame}
                aria-label={status ? `${name} · ${status}` : name}
                disabled={!ready || !skill.available}
                onClick={() => onSkill(skill.id)}
              >
                <SkillIcon id={skill.id} className="size-full object-contain" />
                {status && (
                  <span className="absolute inset-0 grid place-items-center bg-black/70 text-white">
                    {masteryLevel < skill.level ? (
                      <Lock size={16} />
                    ) : (
                      skill.remaining || <Lock size={16} />
                    )}
                  </span>
                )}
              </Button>
              <Text variant="body-sm">{name}</Text>
              {status && (
                <Text variant="body-sm" tone="secondary">
                  {status}
                </Text>
              )}
            </div>
          )
        })}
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
            <Text variant="body-sm" aria-hidden="true">
              {caption}
            </Text>
          </div>
        ))}
      </div>
      {skills.length > 0 && (
        <div className="mt-2 flex justify-center">
          <Button variant="ghost" onClick={() => setHelp(true)}>
            Consultar habilidades
          </Button>
        </div>
      )}
      {help && (
        <BottomSheet open title="Habilidades" onClose={() => setHelp(false)}>
          <div className="space-y-2 p-3">
            {skills.map((skill) => (
              <SkillDetails key={skill.id} skill={skill} level={masteryLevel} />
            ))}
          </div>
        </BottomSheet>
      )}
    </div>
  )
}
