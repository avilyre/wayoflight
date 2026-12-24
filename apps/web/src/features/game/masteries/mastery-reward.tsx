import type { CSSProperties } from 'react'
import type { MasteryReward } from '@/shared/lib/mastery'
import { getGameImage } from '@/shared/lib/game-images'
import { ListEntry } from '@/shared/ui/list-entry'
import { ResourceBar } from '../resource-bar'
import { familyNames } from './skill-copy'
import './mastery-reward.css'

export function MasteryRewardContent({ reward }: { reward: MasteryReward }) {
  return (
    <ListEntry
      icon={
        <img
          src={getGameImage('interface', 'masteries')}
          alt=""
          className="size-8 object-contain"
        />
      }
      title={`Nv. ${reward.level} Maestria com ${familyNames[reward.family]}`}
      description={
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
      }
    />
  )
}
