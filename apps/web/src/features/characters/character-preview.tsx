import { BowArrow, PersonStanding, Sword, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import type { Family } from '@/shared/lib/mastery'
import { Button } from '@/shared/ui/button'
import { Separator } from '@/shared/ui/separator'
import { Text } from '@/shared/ui/text'
import { CharacterBody, CharacterPreviewRing } from './character-visuals'

type PreviewAppearance = 'base' | Family

const previewOptions: ReadonlyArray<{
  id: PreviewAppearance
  label: string
  caption: string
  icon: LucideIcon
  arcOffset: string
  weaponFamily?: Family
}> = [
  {
    id: 'base',
    label: 'Padrão',
    caption: 'Visual padrão (sem arma)',
    icon: PersonStanding,
    arcOffset: '-translate-x-2 min-[375px]:-translate-x-3',
  },
  {
    id: 'sword',
    label: 'Espada',
    caption: 'Visual ao equipar: Espada',
    icon: Sword,
    arcOffset: 'translate-x-0',
    weaponFamily: 'sword',
  },
  {
    id: 'bow',
    label: 'Arco',
    caption: 'Visual ao equipar: Arco',
    icon: BowArrow,
    arcOffset: '-translate-x-2 min-[375px]:-translate-x-3',
    weaponFamily: 'bow',
  },
]

export function CharacterPreview({ modelId }: { modelId: string }) {
  const [selected, setSelected] = useState<PreviewAppearance>('base')
  const [hasInteracted, setHasInteracted] = useState(false)
  const current =
    previewOptions.find((option) => option.id === selected) ??
    previewOptions[0]!

  return (
    <>
      <div className="relative isolate py-2">
        <CharacterPreviewRing className="absolute left-[44%] top-1/2 w-[min(94%,21.5rem)] -translate-x-1/2 -translate-y-1/2 min-[375px]:left-[45%]" />
        <div key={current.id} className="character-preview-enter">
          <CharacterBody
            modelId={modelId}
            weaponFamily={current.weaponFamily}
            className="-translate-x-[6%] min-[375px]:-translate-x-[5%]"
          />
        </div>
        <div
          role="group"
          aria-label="Prévia do visual por arma"
          className="absolute right-0 top-1/2 z-10 flex -translate-y-1/2 flex-col items-end gap-3.5 min-[375px]:gap-4"
        >
          {previewOptions.map((option) => {
            const active = option.id === current.id
            const Icon = option.icon
            return (
              <div
                key={option.id}
                className={cn(
                  'relative isolate flex items-center justify-end',
                  option.arcOffset,
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    data-preview-pill
                    className={cn(
                      'character-pill-enter pointer-events-none absolute right-[calc(100%-1rem)] z-0 flex h-8 items-center whitespace-nowrap rounded-l-full border border-r-0 border-[var(--gold-primary)]/80 bg-gradient-to-r from-[var(--button-background)] to-[var(--bronze-deep)] pl-3.5 pr-5 font-[family-name:var(--font-display)] text-xs font-semibold tracking-[0.08em] text-[var(--button-foreground)] uppercase shadow-[var(--shadow-soft)] min-[375px]:h-9 min-[375px]:pl-4 min-[375px]:pr-6',
                      !hasInteracted && 'character-pill-enter-initial',
                    )}
                  >
                    {option.label}
                  </span>
                )}
                <Button
                  type="button"
                  size="icon-lg"
                  variant={active ? 'solid' : 'outline'}
                  aria-pressed={active}
                  onClick={() => {
                    setHasInteracted(true)
                    setSelected(option.id)
                  }}
                  className={cn(
                    'z-10 size-14 cursor-pointer rounded-full p-0 transition-[box-shadow,background-color,border-color] duration-200 motion-reduce:transition-none min-[375px]:size-[3.75rem]',
                    active
                      ? 'border-[var(--gold-light)]/85 shadow-[var(--shadow-ornament)] ring-1 ring-[var(--gold-primary)]/40'
                      : 'border-[var(--bronze-highlight)]/75 bg-[var(--panel-background)]/90 text-[var(--text-primary)] shadow-[var(--shadow-soft)] hover:border-[var(--gold-primary)] hover:bg-[var(--panel-background-alt)]',
                  )}
                >
                  <Icon aria-hidden="true" className="size-6 stroke-[1.75]" />
                  <span className="sr-only">{option.label}</span>
                </Button>
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Separator className="min-w-0 flex-1 bg-[var(--gold-dark)]/50" />
        <Text
          key={current.id}
          as="p"
          variant="body-sm"
          tone="secondary"
          className="character-caption-enter shrink-0 text-center"
        >
          {current.caption}
        </Text>
        <Separator className="min-w-0 flex-1 bg-[var(--gold-dark)]/50" />
      </div>
    </>
  )
}
