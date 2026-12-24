import { useState } from 'react'
import type { Character } from '@/shared/lib/character'
import type { Family } from '@/shared/lib/mastery'
import { MasterySheet } from './mastery-sheet'
import { SkillSlots } from './skill-slots'

export function MasteryAccess({ player }: { player: Character }) {
  const [masteryFamily, setMasteryFamily] = useState<Family | null>(null)
  const equippedFamily = player.equipment.weapon?.masteryFamily
  const masteries = player.masteries ?? []

  return (
    <>
      <SkillSlots
        mastery={masteries.find(({ family }) => family === equippedFamily)}
        onOpen={() =>
          setMasteryFamily(equippedFamily ?? masteries[0]?.family ?? 'sword')
        }
      />
      {masteryFamily && (
        <MasterySheet
          masteries={masteries}
          selected={masteryFamily}
          onSelect={setMasteryFamily}
          onClose={() => setMasteryFamily(null)}
        />
      )}
    </>
  )
}
