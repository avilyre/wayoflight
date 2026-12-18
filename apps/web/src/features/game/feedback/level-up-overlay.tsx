import { ChevronRight } from 'lucide-react'
import type { Character } from '@/shared/lib/character'
import { numberFormatter } from '@/shared/lib/number-format'
import { FeedbackOverlay } from '@/shared/ui/feedback-overlay'

export function LevelUpOverlay({
  before,
  after,
  onClose,
}: {
  before: Character
  after: Character
  onClose: () => void
}) {
  const changes = [
    ['maxHp', 'Vida máxima'],
    ['strength', 'Força'],
    ['defense', 'Defesa'],
    ['speed', 'Velocidade'],
  ] as const

  return (
    <FeedbackOverlay
      heading="Novo nível"
      closeLabel="Fechar feedback de nível"
      onClose={onClose}
    >
      <span className="mt-3 block font-[family-name:var(--font-display)] text-7xl leading-none font-extrabold tabular-nums">
        {after.level}
      </span>
      <span
        className="mt-4 block space-y-1 text-left"
        aria-label="Atributos alterados ao subir de nível"
      >
        {changes
          .filter(([key]) => before[key] !== after[key])
          .map(([key, label]) => (
            <span
              key={key}
              className="flex justify-between gap-3 text-sm tabular-nums"
            >
              <span>{label}</span>
              <span className="flex items-center gap-1">
                {numberFormatter.format(before[key])}
                <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                <strong className="text-[var(--success)]">
                  {numberFormatter.format(after[key])}
                </strong>{' '}
                <span className="text-[var(--success)]">
                  (+{numberFormatter.format(after[key] - before[key])})
                </span>
              </span>
            </span>
          ))}
      </span>
    </FeedbackOverlay>
  )
}
