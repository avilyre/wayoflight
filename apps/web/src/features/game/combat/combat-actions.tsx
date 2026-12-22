import { getGameImage } from '@/shared/lib/game-images'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'

const frame =
  'grid size-14 place-items-center rounded-md border border-[var(--border)] bg-[var(--panel-muted)] p-0'

export function CombatActions({
  ready,
  chance,
  onAttack,
  onFlee,
}: {
  ready: boolean
  chance: number
  onAttack: () => void
  onFlee: () => void
}) {
  const fleeCaption = `Chance: ${Math.round(chance)}%`
  const actions = [
    {
      label: 'Atacar',
      caption: 'Atacar',
      icon: 'attack',
      variant: 'solid',
      run: onAttack,
    },
    {
      label: `Fugir — ${fleeCaption}`,
      caption: fleeCaption,
      icon: 'escape',
      variant: 'outline',
      run: onFlee,
    },
  ] as const
  const captionStyle =
    'whitespace-nowrap text-center text-[10px] tracking-normal'

  return (
    <div className="flex justify-center gap-3">
      {actions.map(({ label, caption, icon, variant, run }) => (
        <div key={icon} className="flex flex-col items-center gap-1.5">
          <Button
            variant={variant}
            className={frame}
            aria-label={label}
            title={label}
            disabled={!ready}
            onClick={run}
          >
            <img
              src={getGameImage('interface', icon)}
              className="size-11 object-contain"
              alt=""
              draggable={false}
            />
          </Button>
          <Text
            variant="label-mono"
            tone={ready ? 'primary' : 'tertiary'}
            className={captionStyle}
            aria-hidden="true"
          >
            {caption}
          </Text>
        </div>
      ))}
      {[1, 2].map((slot) => (
        <div
          key={slot}
          className="flex flex-col items-center gap-1.5"
          aria-hidden="true"
        >
          <div className={frame} />
          <Text variant="label-mono" className={captionStyle}>
            Vazio
          </Text>
        </div>
      ))}
    </div>
  )
}
