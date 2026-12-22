import { useState } from 'react'
import { getGameImage } from '@/shared/lib/game-images'
import { ListEntry } from '@/shared/ui/list-entry'
import type { Family, Mastery, Skill } from '@/shared/lib/mastery'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { Panel } from '@/shared/ui/panel'
import { Tabs } from '@/shared/ui/tabs'
import { Text } from '@/shared/ui/text'
import { PlayerLevel } from '../player-status-display'
import { ExperienceBar } from '../resource-bar'
import {
  familyNames,
  formatTurns,
  SkillDescription,
  SkillIcon,
  skillCopy,
} from './skill-details'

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

function WeaponLevel({ family, level }: { family: Family; level: number }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-sm font-semibold">
      <PlayerLevel level={level} />
      <span className="min-w-0 truncate">{familyNames[family]}</span>
    </span>
  )
}

function SkillDetailSheet({
  skill,
  level,
  family,
  onClose,
}: {
  skill: Skill
  level: number
  family: Family
  onClose: () => void
}) {
  const copy = skillCopy[skill.id]
  const upgraded = skill.upgrade !== undefined && level >= skill.upgrade

  return (
    <BottomSheet
      open
      title={copy.name}
      subtitle="Habilidade"
      icon={
        <SkillIcon
          id={skill.id}
          className="size-10 rounded-md object-contain"
        />
      }
      onClose={onClose}
    >
      <div className="space-y-3 p-4">
        <SkillDescription>{copy.effect(upgraded)}</SkillDescription>
        <section className="space-y-1">
          <Text as="h3" variant="label-mono">
            Tempo de recarga
          </Text>
          <Text as="p" variant="body-sm">
            {formatTurns(skill.cooldown)}
          </Text>
        </section>
        {level < skill.level && (
          <section className="space-y-1">
            <Text as="h3" variant="label-mono">
              Desbloqueio
            </Text>
            <p>
              <WeaponLevel level={skill.level} family={family} />
            </p>
          </section>
        )}
        {skill.upgrade !== undefined && 'upgrade' in copy && (
          <section className="space-y-1">
            <Text as="h3" variant="label-mono">
              Aprimoramento
            </Text>
            <p className="flex items-center">
              <WeaponLevel level={skill.upgrade} family={family} />
              {upgraded && (
                <Text
                  as="span"
                  variant="body-sm"
                  tone="success"
                  className="ml-1"
                >
                  · Adquirido
                </Text>
              )}
            </p>
            {!upgraded && <SkillDescription>{copy.upgrade}</SkillDescription>}
          </section>
        )}
      </div>
    </BottomSheet>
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
    family: Family
  } | null>(null)

  return (
    <>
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
                {mastery.skills.map((skill) => {
                  const locked = mastery.level < skill.level
                  return (
                    <ListEntry
                      key={skill.id}
                      icon={
                        <SkillIcon
                          id={skill.id}
                          className="size-full rounded-full"
                        />
                      }
                      title={skillCopy[skill.id].name}
                      description={
                        locked
                          ? `Requer nível ${skill.level}`
                          : `Recarga de ${formatTurns(skill.cooldown)}`
                      }
                      locked={locked}
                      opensDialog
                      onClick={() =>
                        setDetail({
                          skill,
                          level: mastery.level,
                          family: mastery.family,
                        })
                      }
                    />
                  )
                })}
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
