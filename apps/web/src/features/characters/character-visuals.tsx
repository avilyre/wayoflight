import { cn } from '@/shared/lib/cn'
import { getCharacterImage } from '@/shared/lib/game-images'
import type { Family } from '@/shared/lib/mastery'
import { Button } from '@/shared/ui/button'
import { CharacterPortrait } from '@/shared/ui/character-portrait'
import type { Character } from './character-api'

const bodyAlt: Record<Family, string> = {
  sword: 'Personagem masculino com espada',
  bow: 'Personagem masculino com arco',
}

export function CharacterPreviewRing({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none aspect-square rounded-full shadow-[var(--shadow-ornament)]',
        className,
      )}
    >
      <svg
        viewBox="0 0 320 320"
        fill="none"
        className="size-full overflow-visible"
      >
        <circle
          cx="160"
          cy="160"
          r="148"
          stroke="var(--bronze-highlight)"
          strokeOpacity="0.6"
          strokeWidth="1.25"
        />
        <g className="character-ring-spin">
          <circle
            cx="160"
            cy="160"
            r="142"
            stroke="var(--gold-primary)"
            strokeOpacity="0.38"
            strokeWidth="0.75"
            strokeDasharray="36 14 6 14"
          />
          <circle
            cx="160"
            cy="160"
            r="134"
            stroke="var(--gold-primary)"
            strokeOpacity="0.3"
            strokeWidth="4"
            strokeDasharray="1 5.5"
          />
        </g>
        <g className="character-ring-counter-spin">
          <circle
            cx="160"
            cy="160"
            r="116"
            stroke="var(--gold-dark)"
            strokeOpacity="0.38"
            strokeWidth="1"
            strokeDasharray="24 10 4 10"
          />
          <circle
            cx="160"
            cy="160"
            r="92"
            stroke="var(--bronze-highlight)"
            strokeOpacity="0.2"
            strokeWidth="0.75"
            strokeDasharray="14 8"
          />
        </g>
        <polygon
          points="160,3 164,14 160,25 156,14"
          fill="var(--gold-light)"
          fillOpacity="0.85"
        />
        <polygon
          points="160,295 164,306 160,317 156,306"
          fill="var(--gold-light)"
          fillOpacity="0.85"
        />
        <polygon
          points="3,160 14,156 25,160 14,164"
          fill="var(--gold-primary)"
          fillOpacity="0.7"
        />
        <polygon
          points="262,160 270,157 278,160 270,163"
          fill="var(--gold-primary)"
          fillOpacity="0.45"
        />
        <circle
          cx="266.5"
          cy="57.2"
          r="2.75"
          fill="var(--gold-light)"
          stroke="var(--bronze-deep)"
          strokeWidth="1"
        />
        <circle
          cx="299.9"
          cy="111.8"
          r="3.25"
          fill="var(--gold-light)"
          stroke="var(--bronze-deep)"
          strokeWidth="1"
        />
        <circle
          cx="299.9"
          cy="208.2"
          r="3.25"
          fill="var(--gold-light)"
          stroke="var(--bronze-deep)"
          strokeWidth="1"
        />
      </svg>
    </div>
  )
}

export function CharacterBody({
  modelId,
  weaponFamily,
  className,
}: {
  modelId: string
  weaponFamily?: Family
  className?: string
}) {
  const body = getCharacterImage(modelId, 'body', weaponFamily)
  return (
    body && (
      <div
        className={cn(
          'relative h-[min(51svh,28rem)] overflow-y-clip [mask-image:linear-gradient(to_top,transparent,#000_2.5rem)]',
          className,
        )}
      >
        <img
          src={body}
          alt={weaponFamily ? bodyAlt[weaponFamily] : 'Personagem masculino'}
          className="absolute left-1/2 top-0 h-[190%] w-auto max-w-none -translate-x-1/2"
        />
      </div>
    )
  )
}

export function CharacterSummary({
  character,
  onPlay,
}: {
  character: Character
  onPlay: () => void
}) {
  return (
    <Button
      variant="outline"
      onClick={onPlay}
      aria-label={`Jogar com ${character.name}`}
      className="h-auto w-full min-w-0 justify-start gap-3 p-1 pr-5 text-left whitespace-normal hover:bg-[var(--panel-muted)]"
    >
      <CharacterPortrait modelId={character.modelId} className="size-16" />
      <span className="min-w-0">
        <span className="block text-sm text-[var(--text-secondary)]">
          Nível {character.level}
        </span>
        <span className="block wrap-anywhere text-lg font-semibold">
          {character.name}
        </span>
      </span>
    </Button>
  )
}
