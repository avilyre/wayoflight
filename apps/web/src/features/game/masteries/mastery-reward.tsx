import type { CSSProperties } from 'react'
import type { MasteryReward } from '@/shared/lib/mastery'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'
import { ResourceBar } from '../resource-bar'
import { familyNames, SkillIcon, skillCopy } from './skill-details'

export function MasteryRewardContent({ reward }: { reward: MasteryReward }) {
  return (
    <Panel className="space-y-2 p-3">
      <Text as="h3" variant="body-sm">
        Maestria de {familyNames[reward.family]} ·{' '}
        {reward.xp ? `+${reward.xp} XP` : 'Domínio completo'}
      </Text>
      {reward.level > reward.previousLevel && (
        <Text as="p" variant="body-sm">
          Nível {reward.previousLevel} → {reward.level}
        </Text>
      )}
      <ResourceBar
        resource="experience"
        label="Experiência de maestria"
        value={reward.totalXp}
        max={reward.nextXp ?? reward.totalXp}
        capped={reward.nextXp === null}
        fillClassName={reward.xp > 0 ? 'mastery-reward-fill' : undefined}
        fillStyle={
          {
            '--mastery-progress-start': reward.totalXp
              ? reward.previousXp / reward.totalXp
              : 1,
          } as CSSProperties
        }
      />
      {[...reward.unlocked, ...reward.upgraded].map((id) => (
        <div className="flex items-center gap-2" key={id}>
          <SkillIcon id={id} className="size-8 rounded-md" />
          <Text variant="body-sm">
            {reward.unlocked.includes(id)
              ? 'Habilidade aprendida'
              : 'Habilidade aprimorada'}{' '}
            · {skillCopy[id].name}
          </Text>
        </div>
      ))}
    </Panel>
  )
}
