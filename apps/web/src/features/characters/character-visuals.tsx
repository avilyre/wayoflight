import { cn } from '@/shared/lib/cn'
import type { Character } from './character-api'

const models: Record<string, { body: string; portrait: string }> = {
  'male-01': {
    body: '/assets/characters/male-01/body.webp',
    portrait: '/assets/characters/male-01/portrait.webp',
  },
}

export function CharacterBody({ modelId }: { modelId: string }) {
  const body = models[modelId]?.body
  return (
    body && (
      <div className="relative h-[min(51svh,28rem)] overflow-hidden [mask-image:linear-gradient(to_top,transparent,#000_2.5rem)]">
        <img
          src={body}
          alt="Personagem masculino"
          className="absolute left-1/2 top-0 h-[190%] w-auto max-w-none -translate-x-1/2"
        />
      </div>
    )
  )
}

export function CharacterPortrait({
  modelId,
  className,
}: {
  modelId: string
  className?: string
}) {
  const portrait = models[modelId]?.portrait
  return (
    portrait && (
      <img
        src={portrait}
        alt=""
        className={cn(
          'shrink-0 rounded-full border border-[var(--border)] bg-[var(--panel-background)] object-cover',
          className,
        )}
      />
    )
  )
}

export function CharacterSummary({ character }: { character: Character }) {
  return (
    <div className="flex w-full min-w-0 items-center gap-3 rounded-full border border-[var(--border)] p-1 pr-5">
      <CharacterPortrait modelId={character.modelId} className="size-16" />
      <div className="min-w-0">
        <p className="text-sm text-[var(--text-secondary)]">
          Nível {character.level}
        </p>
        <p className="wrap-anywhere text-lg font-semibold">{character.name}</p>
      </div>
    </div>
  )
}
