import { ChevronDown, ChevronUp, Search } from 'lucide-react'
import { useEffect, type MouseEventHandler } from 'react'
import { cn } from '@/shared/lib/cn'
import { resolveGameImage } from '@/shared/lib/game-images'
import { BackButton } from '@/shared/ui/back-button'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'
import type { ExplorationArea, OutdoorLocation } from './location-api'

const directions = {
  forward: {
    Icon: ChevronUp,
    position: 'top-0',
    label: 'Avançar para ',
  },
  back: { Icon: ChevronDown, position: 'bottom-0', label: 'Retornar para ' },
}

function SceneSearch({
  hunting,
  searching,
  disabled,
  onClick,
}: {
  hunting: boolean
  searching: boolean
  disabled: boolean
  onClick: MouseEventHandler<HTMLButtonElement>
}) {
  return (
    <Button
      size="icon-lg"
      variant="outline"
      className={cn(
        'absolute left-1/2 top-1/2 size-12 -translate-x-1/2 -translate-y-1/2 border-[var(--gold-primary)] bg-[var(--background)]/75 text-[var(--gold-primary)] shadow-[var(--shadow-card)]',
        searching &&
          'motion-safe:animate-pulse motion-safe:[animation-duration:1.2s] disabled:opacity-100',
      )}
      aria-label={hunting ? 'Buscar inimigo' : 'Buscar recursos'}
      disabled={disabled || searching}
      onClick={onClick}
    >
      <Search aria-hidden />
    </Button>
  )
}

function SceneMovement({
  direction,
  destination,
  disabled,
  onClick,
}: {
  direction: keyof typeof directions
  destination?: string
  disabled: boolean
  onClick: () => void
}) {
  const { Icon, position, label } = directions[direction]
  return (
    <Button
      size="icon-lg"
      variant="outline"
      className={cn('absolute left-1/2 size-11 -translate-x-1/2', position)}
      disabled={disabled}
      aria-label={destination ? label + destination : 'Voltar aos arredores'}
      onClick={onClick}
    >
      <Icon aria-hidden />
    </Button>
  )
}

export function ExplorationSceneStage({
  area,
  location,
  imageAttempt,
  hunting,
  searching,
  blocked,
  searchDisabled,
  onImageError,
  onNavigate,
  onSearch,
}: {
  area: ExplorationArea
  location: OutdoorLocation
  imageAttempt: number
  hunting: boolean
  searching: boolean
  blocked: boolean
  searchDisabled: boolean
  onImageError: () => void
  onNavigate: (connectionId?: string) => void
  onSearch: MouseEventHandler<HTMLButtonElement>
}) {
  const forward = area.connections.find(
    ({ direction }) => direction === 'forward',
  )
  const back = area.connections.find(({ direction }) => direction === 'back')

  useEffect(() => {
    for (const connection of area.connections) {
      const neighbor = location.areas.find(
        ({ id }) => id === connection.targetAreaId,
      )
      const src = neighbor && resolveGameImage(neighbor.image)
      if (src) new Image().src = src
    }
  }, [area, location.areas])

  return (
    <div className="exploration-scene relative isolate flex aspect-[4/5] max-h-[51dvh] shrink-0 flex-col bg-[var(--background)]">
      <img
        key={imageAttempt}
        src={resolveGameImage(area.image)}
        alt=""
        onError={onImageError}
        className="absolute inset-0 -z-20 size-full object-cover"
      />
      <div className="exploration-scrim pointer-events-none absolute inset-0 -z-10" />
      <header className="relative px-14 pt-[max(2rem,env(safe-area-inset-top)+0.75rem)] text-center">
        <div className="absolute left-3">
          <BackButton
            className="size-11"
            disabled={blocked}
            onBack={() => onNavigate(back?.id)}
          />
        </div>
        <Text as="h1" variant="headline-lg" className="uppercase">
          {location.name}
        </Text>
        <Text as="p" variant="body-sm">
          {area.name}
        </Text>
      </header>
      <div className="relative mt-2 mb-4 flex-1">
        {forward && (
          <SceneMovement
            direction="forward"
            destination={
              location.areas.find(({ id }) => id === forward.targetAreaId)?.name
            }
            disabled={blocked}
            onClick={() => onNavigate(forward.id)}
          />
        )}
        <SceneMovement
          direction="back"
          destination={
            location.areas.find(({ id }) => id === back?.targetAreaId)?.name
          }
          disabled={blocked}
          onClick={() => onNavigate(back?.id)}
        />
        <SceneSearch
          hunting={hunting}
          searching={searching}
          disabled={searchDisabled}
          onClick={onSearch}
        />
      </div>
    </div>
  )
}
