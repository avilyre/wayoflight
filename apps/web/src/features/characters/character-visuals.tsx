import { ChevronRight } from 'lucide-react'
import { cn } from '@/shared/lib/cn'
import { getCharacterImage, getGameImage } from '@/shared/lib/game-images'
import type { Family } from '@/shared/lib/mastery'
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
  onCreate,
}: {
  character: Character | null
  onPlay: () => void
  onCreate: () => void
}) {
  const weaponFamily = character?.equipment.weapon?.masteryFamily
  const bodyImage = character
    ? getCharacterImage(character.modelId, 'body', weaponFamily)
    : undefined

  return (
    <button
      type="button"
      onClick={character ? onPlay : onCreate}
      aria-label={character ? `Jogar com ${character.name}` : undefined}
      className="group relative flex min-h-[17.5rem] w-full cursor-pointer flex-col justify-end rounded-[var(--card-radius)] p-px text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[var(--card-radius)] border border-[var(--border)] shadow-[var(--shadow-card)] transition-colors group-hover:border-[var(--border-strong)]"
      >
        <img
          src={getGameImage('city', 'entrance')}
          alt=""
          className="size-full object-cover object-[center_42%] motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
        />
        <span className="character-card-scrim absolute inset-0" />
      </span>

      {bodyImage && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-px -top-14 bottom-px z-10 overflow-hidden rounded-b-[calc(var(--card-radius)-1px)]"
        >
          <img
            src={bodyImage}
            alt=""
            draggable={false}
            data-character-artwork
            className="absolute top-0 left-1/2 h-[33.5rem] w-auto max-w-none -translate-x-1/2 select-none motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.03]"
          />
        </span>
      )}

      <span className="relative z-20 flex min-h-[5.125rem] w-full items-center justify-between gap-3 rounded-b-[calc(var(--card-radius)-1px)] border-t border-[var(--card-footer-line)] bg-[var(--card-footer)] px-5 py-3.5 backdrop-blur-[2px]">
        <span className="min-w-0">
          <span className="block truncate font-[family-name:var(--font-display)] text-[1.5rem] leading-tight font-bold text-[var(--text-heading)] min-[375px]:text-[1.625rem]">
            {character ? character.name : 'Criar Personagem'}
          </span>
          {character && (
            <span className="mt-0.5 block text-[0.9375rem] leading-snug text-[var(--text-secondary)]">
              Nível {character.level}
            </span>
          )}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-6 shrink-0 text-[var(--text-heading)] transition-transform motion-safe:group-hover:translate-x-0.5"
          strokeWidth={1.75}
        />
      </span>
    </button>
  )
}
