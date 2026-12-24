import type { CSSProperties } from 'react'
import { healthNumber } from '@/shared/lib/format-number'
import type { CombatImpact, ImpactBatch } from './combat-impacts'
import './combat-impact-layer.css'

const announcementSources = {
  enemy: 'Dano causado',
  player: 'Dano recebido',
} as const

export function CombatImpactLayer({
  batch,
  target,
}: {
  batch?: ImpactBatch
  target: CombatImpact['target']
}) {
  return batch?.impacts.map((impact, index) =>
    impact.target === target ? (
      <span
        key={`${batch.id}:${index}`}
        aria-hidden="true"
        className="combat-impact"
        data-impact={impact.pattern}
        data-target={target}
        data-intense={impact.intense || undefined}
        style={
          {
            '--impact-delay': `${impact.delay}ms`,
            '--impact-offset': `${(impact.offset ?? 0) * 20}px`,
          } as CSSProperties
        }
      >
        {target !== 'initiative' && <span className="combat-impact-ring" />}
        <span className="combat-impact-accent" />
        {impact.amount !== undefined && (
          <span className="combat-impact-number">
            −{healthNumber.format(impact.amount)}
          </span>
        )}
      </span>
    ) : null,
  )
}

export function CombatImpactAnnouncement({ batch }: { batch?: ImpactBatch }) {
  const message = batch?.impacts
    .flatMap(({ target, amount }) =>
      target === 'initiative' || amount === undefined
        ? []
        : [`${announcementSources[target]}: ${healthNumber.format(amount)}`],
    )
    .join('. ')
  return (
    <span role="status" className="sr-only">
      {message && <span key={batch?.id}>{message}</span>}
    </span>
  )
}
