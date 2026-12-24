import type { Mastery } from '@/shared/lib/mastery'
import { Button } from '@/shared/ui/button'
import { LockedIconOverlay } from '@/shared/ui/icon-overlay'
import { InventorySection } from '../inventory-section'
import { skillCopy } from './skill-copy'
import { SkillIcon } from './skill-details'

export function SkillSlots({
  mastery,
  onOpen,
}: {
  mastery?: Mastery
  onOpen: () => void
}) {
  return (
    <InventorySection title="Habilidades" defaultOpen>
      <div className="grid grid-cols-3 gap-1 min-[375px]:gap-2">
        {[0, 1, 2].map((index) => {
          const skill = mastery?.skills[index]
          const locked = mastery && skill && mastery.level < skill.level
          const label = skill
            ? `${skillCopy[skill.id].name}${locked ? ', bloqueada' : ''}`
            : `Espaço de habilidade ${index + 1} vazio`

          return (
            <Button
              key={index}
              variant="outline"
              size="icon-lg"
              className="relative aspect-square h-auto w-full max-w-12 rounded-full bg-[var(--panel-muted)] p-0"
              aria-label={`${label}. Abrir Maestrias`}
              aria-haspopup="dialog"
              onClick={onOpen}
            >
              {skill && (
                <SkillIcon
                  id={skill.id}
                  className="size-full rounded-full object-cover"
                />
              )}
              {locked && <LockedIconOverlay />}
            </Button>
          )
        })}
      </div>
    </InventorySection>
  )
}
