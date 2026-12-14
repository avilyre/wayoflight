import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { getCharacterImage } from '@/shared/lib/game-images'

export function CharacterPortrait({
  modelId,
  name,
  className,
}: {
  modelId: string
  name?: string
  className?: string
}) {
  const [failedSource, setFailedSource] = useState<string>()
  const source = getCharacterImage(modelId, 'portrait')
  const frame = cn(
    'shrink-0 rounded-full border border-[var(--border)] bg-[var(--panel-background)] object-cover',
    className,
  )

  if (!source || source === failedSource) {
    return (
      <span
        aria-hidden="true"
        className={cn(frame, 'grid place-items-center font-semibold')}
      >
        {name?.charAt(0).toUpperCase() || '?'}
      </span>
    )
  }

  return (
    <img
      src={source}
      alt=""
      className={frame}
      onError={() => setFailedSource(source)}
    />
  )
}
