import { useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import { ListEntry } from '@/shared/ui/list-entry'
import type { Family, Mastery, Skill } from '@/shared/lib/mastery'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Panel } from '@/shared/ui/panel'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { ExperienceBar } from '../resource-bar'
import { familyNames, SkillEffect, SkillIcon, skillCopy } from './skill-details'

export function MasteryProgress({ mastery }: { mastery: Mastery }) {
  return (
    <Panel className="space-y-2 p-3">
      <Text as="h3" variant="body-sm">
        {familyNames[mastery.family]} · Nv. {mastery.level}
      </Text>
      <ExperienceBar value={mastery.xp} max={mastery.nextXp} />
      {mastery.nextXp === null && (
        <Text as="p" variant="body-sm">
          Domínio completo
        </Text>
      )}
    </Panel>
  )
}

function MasterySkillEntry({ skill, level }: { skill: Skill; level: number }) {
  const [expanded, setExpanded] = useState(false)
  const locked = level < skill.level

  return (
    <>
      <ListEntry
        icon={<SkillIcon id={skill.id} className="size-full rounded-full" />}
        title={skillCopy[skill.id].name}
        description={
          locked
            ? `Requer nível ${skill.level}`
            : `Recarga de ${skill.cooldown} ações`
        }
        locked={locked}
        expanded={expanded}
        onClick={() => setExpanded((open) => !open)}
      />
      {expanded && (
        <Panel className="px-3 pb-2">
          <SkillEffect skill={skill} level={level} />
        </Panel>
      )}
    </>
  )
}

export function MasterySheet({
  masteries,
  selected,
  onSelect,
  onClose,
}: {
  masteries: readonly Mastery[]
  selected: Family
  onSelect: (family: Family) => void
  onClose: () => void
}) {
  return (
    <Tabs.Root
      value={selected}
      onValueChange={(value) => {
        if (value === 'sword' || value === 'bow') onSelect(value)
      }}
    >
      <BottomSheet
        open
        size="expanded"
        title="Maestrias"
        onClose={onClose}
        icon={
          <img
            src={getGameImage('interface', 'masteries')}
            alt=""
            className="size-10"
          />
        }
        contentKey={selected}
        tabs={
          <Tabs.List aria-label="Família de arma">
            {masteries.map(({ family }) => (
              <Tabs.Trigger key={family} value={family}>
                {familyNames[family]}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        }
      >
        {masteries.map((mastery) => (
          <Tabs.Content
            key={mastery.family}
            value={mastery.family}
            className="mx-auto max-w-2xl p-3"
          >
            <div className="space-y-3">
              <MasteryProgress mastery={mastery} />
              <Text as="h3" variant="label-mono">
                Habilidades
              </Text>
              {mastery.skills.map((skill) => (
                <MasterySkillEntry
                  key={skill.id}
                  skill={skill}
                  level={mastery.level}
                />
              ))}
            </div>
          </Tabs.Content>
        ))}
        {masteries.length === 0 && (
          <Text as="p" variant="body-sm" className="p-3">
            Nenhuma maestria disponível.
          </Text>
        )}
      </BottomSheet>
    </Tabs.Root>
  )
}
