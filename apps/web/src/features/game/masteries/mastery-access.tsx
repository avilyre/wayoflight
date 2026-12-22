import { useState } from 'react'
import type { Character } from '@/shared/lib/character'
import type { Family } from '@/shared/lib/mastery'
import { gameCommand } from '../combat/combat-api'
import { MasterySheet } from './mastery-sheet'
import { SkillSlots } from './skill-slots'

export function MasteryAccess({
  player,
  onError,
}: {
  player: Character
  onError: (error: unknown) => void
}) {
  const [masteryFamily, setMasteryFamily] = useState<Family | null>(null)
  const [seenMasteries, setSeenMasteries] = useState<
    Partial<Record<Family, number>>
  >({})
  const equippedFamily = player.equipment.weapon?.masteryFamily
  const masteries = player.masteries ?? []
  function viewMastery(family: Family) {
    setMasteryFamily(family)
    const mastery = masteries.find((entry) => entry.family === family)
    if (!mastery?.hasNew || (seenMasteries[family] ?? 0) >= mastery.level)
      return
    void gameCommand('combat/mastery-seen', {
      characterId: player.id,
      family,
      level: mastery.level,
    })
      .then(() => {
        setSeenMasteries((seen) => ({
          ...seen,
          [family]: Math.max(seen[family] ?? 0, mastery.level),
        }))
      })
      .catch(onError)
  }

  return (
    <>
      <SkillSlots
        mastery={masteries.find(({ family }) => family === equippedFamily)}
        onOpen={() =>
          viewMastery(equippedFamily ?? masteries[0]?.family ?? 'sword')
        }
      />
      {masteryFamily && (
        <MasterySheet
          masteries={masteries}
          selected={masteryFamily}
          onSelect={viewMastery}
          onClose={() => setMasteryFamily(null)}
        />
      )}
    </>
  )
}
