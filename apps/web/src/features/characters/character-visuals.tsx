import { getCharacterImage } from '@/shared/lib/game-images'
import type { Family } from '@/shared/lib/mastery'
import { Button } from '@/shared/ui/button'
import { CharacterPortrait } from '@/shared/ui/character-portrait'
import type { Character } from './character-api'

const bodyAlt: Record<Family, string> = {
  sword: 'Personagem masculino com espada',
  bow: 'Personagem masculino com arco',
}

export function CharacterBody({
  modelId,
  weaponFamily,
}: {
  modelId: string
  weaponFamily?: Family
}) {
  const body = getCharacterImage(modelId, 'body', weaponFamily)
  return (
    body && (
      <div className="relative h-[min(51svh,28rem)] overflow-hidden [mask-image:linear-gradient(to_top,transparent,#000_2.5rem)]">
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
