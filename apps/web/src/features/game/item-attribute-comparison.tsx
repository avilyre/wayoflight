import { ChevronRight } from 'lucide-react'
import { useId } from 'react'
import type { Character, InventoryEntry } from '@/shared/lib/character'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'

const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const signed = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})

export function ItemAttributeComparison({
  player,
  entry,
}: {
  player: Character
  entry: InventoryEntry
}) {
  const title = useId()
  const projected = entry.projectedAttributes ?? player
  const projectedHp =
    entry.type === 'consumable'
      ? Math.min(player.maxHp, player.currentHp + entry.healing)
      : player.currentHp
  const rows = [
    {
      label: 'Vida',
      current: player.currentHp,
      next: projectedHp,
      max: player.maxHp,
    },
    { label: 'Força', current: player.strength, next: projected.strength },
    { label: 'Velocidade', current: player.speed, next: projected.speed },
    { label: 'Defesa', current: player.defense, next: projected.defense },
  ]

  return (
    <Panel className="space-y-2 p-3">
      <Text as="h3" id={title} variant="label-mono" tone="tertiary">
        Atributos
      </Text>
      <dl aria-labelledby={title} className="space-y-1">
        {rows.map(({ label, current, next, max }) => {
          const difference = Math.round(next * 100) - Math.round(current * 100)
          const tone =
            difference > 0 ? 'success' : difference < 0 ? 'danger' : 'tertiary'
          const suffix = max === undefined ? '' : `/${number.format(max)}`

          return (
            <div
              key={label}
              className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm"
            >
              <dt className="text-[var(--text-primary)]">{label}</dt>
              <dd className="ml-auto flex items-center gap-1 tabular-nums text-[var(--text-tertiary)]">
                <span>
                  {number.format(current)}
                  {suffix}
                </span>
                <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                <Text as="span" variant="body-sm" tone={tone}>
                  {number.format(next)}
                  {suffix} ({signed.format(difference / 100)})
                </Text>
              </dd>
            </div>
          )
        })}
      </dl>
    </Panel>
  )
}
