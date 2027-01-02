import { useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import {
  isFamily,
  type Family,
  type Mastery,
  type Skill,
} from '@/shared/lib/mastery'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { PlayerLevel } from '../player-status-display'
import { ExperienceBar } from '../resource-bar'
import { familyNames } from './skill-copy'
import { SkillDetailSheet, SkillListEntry } from './skill-details'

function WeaponLevel({ family, level }: { family: Family; level: number }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-sm font-semibold">
      <PlayerLevel level={level} />
      <span className="min-w-0 truncate">{familyNames[family]}</span>
    </span>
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
  const [detail, setDetail] = useState<{
    skill: Skill
    level: number
  } | null>(null)

  return (
    <>
      <Tabs.Root
        value={selected}
        onValueChange={(value) => {
          if (isFamily(value)) onSelect(value)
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
              className="size-10 object-contain"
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
                <section className="space-y-2">
                  <p>
                    <WeaponLevel
                      level={mastery.level}
                      family={mastery.family}
                    />
                  </p>
                  <ExperienceBar value={mastery.xp} max={mastery.nextXp} />
                  {mastery.nextXp === null && (
                    <Text as="p" variant="body-sm">
                      Domínio completo
                    </Text>
                  )}
                </section>
                <Text as="h3" variant="label-mono">
                  Habilidades
                </Text>
                {mastery.skills.map((skill) => (
                  <SkillListEntry
                    key={skill.id}
                    skill={skill}
                    locked={mastery.level < skill.level}
                    onClick={() => setDetail({ skill, level: mastery.level })}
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
      {detail && (
        <SkillDetailSheet {...detail} onClose={() => setDetail(null)} />
      )}
    </>
  )
}
