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
    <section className="space-y-2 rounded-lg border border-[var(--border)]/20 bg-[var(--panel-background)] p-2 shadow-sm">
      <Text as="h2" variant="label-mono" tone="tertiary">
        Atributos do inimigo
      </Text>
      <dl className="grid grid-cols-3 gap-1.5">
        {attributes.map(([label, value]) => (
          <div
            key={label}
            className="flex min-w-0 items-center justify-center gap-1.5 rounded-md bg-[var(--panel-muted)] px-1.5 py-1"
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
