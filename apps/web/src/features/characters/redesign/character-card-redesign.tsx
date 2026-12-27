import { ChevronRight } from 'lucide-react'
import { getCharacterImage, getGameImage } from '@/shared/lib/game-images'
import type { Character } from '../character-api'
import '@/shared/redesign/redesign-tokens.css'

export function CharacterCardRedesign({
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
      className="group relative flex min-h-[17.5rem] w-full cursor-pointer flex-col justify-end rounded-[var(--rd-card-radius)] p-px text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--rd-ring)]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--rd-canvas-solid)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[var(--rd-card-radius)] border border-[var(--rd-border)] shadow-[var(--rd-card-shadow)] transition-colors group-hover:border-[var(--rd-border-strong)]"
      >
        <img
          src={getGameImage('city', 'entrance')}
          alt=""
          className="size-full object-cover object-[center_42%] motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
        />
        <span className="rd-character-card-scrim absolute inset-0" />
      </span>

      {bodyImage && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-px -top-14 bottom-px z-10 overflow-hidden rounded-b-[calc(var(--rd-card-radius)-1px)]"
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

      <span className="relative z-20 flex min-h-[5.125rem] w-full items-center justify-between gap-3 rounded-b-[calc(var(--rd-card-radius)-1px)] border-t border-[var(--rd-card-footer-line)] bg-[var(--rd-card-footer)] px-5 py-3.5 backdrop-blur-[2px]">
        <span className="min-w-0">
          <span className="block truncate font-[family-name:var(--font-display)] text-[1.5rem] leading-tight font-bold text-[var(--rd-text-heading)] min-[375px]:text-[1.625rem]">
            {character ? character.name : 'Criar Personagem'}
          </span>
          {character && (
            <span className="mt-0.5 block text-[0.9375rem] leading-snug text-[var(--rd-text-secondary)]">
              Nível {character.level}
            </span>
          )}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-6 shrink-0 text-[var(--rd-text-heading)] transition-transform motion-safe:group-hover:translate-x-0.5"
          strokeWidth={1.75}
        />
      </span>
    </button>
  )
}
