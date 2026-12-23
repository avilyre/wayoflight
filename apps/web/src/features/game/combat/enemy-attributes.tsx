import { Text } from '@/shared/ui/text'
import type { Battle } from './combat-api'

const combatNumber = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 1,
})

export function EnemyAttributes({ enemy }: { enemy: Battle['enemy'] }) {
  const attributes = [
    ['ATQ', enemy.strength],
    ['DEF', enemy.defense],
    ['VEL', enemy.speed],
  ] as const
  return (
    <section
      aria-label="Atributos do inimigo"
      className="border-t border-[var(--border)]/40 pt-2"
    >
      <dl className="grid grid-cols-3 divide-x divide-[var(--border)]">
        {attributes.map(([label, value]) => (
          <div
            key={label}
            className="flex min-w-0 items-center justify-center gap-1.5 px-1.5 py-1"
          >
            <dt>
              <Text
                as="span"
                variant="label-mono"
                tone="secondary"
                className="text-[9px]"
              >
                {label}
              </Text>
            </dt>
            <dd>
              <Text as="span" variant="body-sm">
                {combatNumber.format(value)}
              </Text>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
