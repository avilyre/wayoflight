import type { Skill } from '@/shared/lib/mastery'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'
import { SkillListEntry } from './skill-details'

export function SkillUpdateOverlay({
  kind,
  skills,
  onClose,
}: {
  kind: 'unlocked' | 'upgraded'
  skills: readonly Skill[]
  onClose: () => void
}) {
  return (
    <FeedbackOverlay
      heading={
        kind === 'unlocked' ? 'Nova habilidade' : 'Habilidade aprimorada'
      }
      onClose={onClose}
    >
      <ul
        aria-label="Habilidades"
        className="relative z-10 mt-4 max-h-[55svh] space-y-3 overflow-y-auto"
      >
        {skills.map((skill) => (
          <li key={skill.id}>
            <SkillListEntry skill={skill} />
          </li>
        ))}
      </ul>
    </FeedbackOverlay>
  )
}
