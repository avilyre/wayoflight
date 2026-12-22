import type { Family, Mastery } from '@/shared/lib/mastery'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Panel } from '@/shared/ui/panel'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { ExperienceBar } from '../resource-bar'
import { familyNames, SkillDetails, skillCopy } from './skill-details'

export function MasteryProgress({ mastery }: { mastery: Mastery }) {
  return (
    <Panel className="space-y-2 p-3">
      <Text as="h3" variant="body-sm">
        {familyNames[mastery.family]} · Nv. {mastery.level}
      </Text>
      <ExperienceBar value={mastery.xp} max={mastery.nextXp} />
      <Text as="p" variant="body-sm">
        {mastery.nextXp === null
          ? 'Domínio completo'
          : `Faltam ${mastery.nextXp - mastery.xp} XP para o próximo nível`}
      </Text>
    </Panel>
  )
}

function nextMilestone(mastery: Mastery) {
  const milestones = mastery.skills.flatMap((skill) => [
    { level: skill.level, label: skillCopy[skill.id].name },
    ...(skill.upgrade
      ? [
          {
            level: skill.upgrade,
            label: `Aprimoramento de ${skillCopy[skill.id].name}`,
          },
        ]
      : []),
  ])
  return milestones
    .sort((left, right) => left.level - right.level)
    .find(({ level }) => level > mastery.level)
}

export function MasterySheet({
  masteries,
  equipped,
  selected,
  onSelect,
  onClose,
}: {
  masteries: readonly Mastery[]
  equipped?: Family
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
        {masteries.map((mastery) => {
          const next = nextMilestone(mastery)
          return (
            <Tabs.Content
              key={mastery.family}
              value={mastery.family}
              className="mx-auto max-w-2xl p-3"
            >
              <div className="space-y-3">
                {equipped === mastery.family && (
                  <Text as="p" variant="body-sm">
                    Arma equipada
                  </Text>
                )}
                <MasteryProgress mastery={mastery} />
                {next && (
                  <Text as="p" variant="body-sm">
                    No nível {next.level} · {next.label}
                  </Text>
                )}
                <Text as="h3" variant="label-mono">
                  Habilidades
                </Text>
                {mastery.skills.map((skill) => (
                  <SkillDetails
                    key={skill.id}
                    skill={skill}
                    level={mastery.level}
                  />
                ))}
              </div>
            </Tabs.Content>
          )
        })}
      </BottomSheet>
    </Tabs.Root>
  )
}
