import { useState, type ReactNode } from 'react'
import { resolveGameImage } from '@/shared/lib/game-images'
import { BackButton } from '@/shared/ui/back-button'
import { Button } from '@/shared/ui/button'
import { Text } from '@/shared/ui/text'

export function useSceneImage() {
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  return {
    failed,
    attempt,
    onError: () => setFailed(true),
    retry: () => {
      setFailed(false)
      setAttempt((current) => current + 1)
    },
  }
}

export function SceneImageRetry({ onRetry }: { onRetry: () => void }) {
  return (
    <Button variant="outline" className="mt-2" onClick={onRetry}>
      Recarregar cenário
    </Button>
  )
}

export function MarketSceneStage({
  title,
  sceneImage,
  imageAttempt,
  blocked,
  onImageError,
  onBack,
  bottomLeftAction,
}: {
  title: string
  sceneImage: string
  imageAttempt: number
  blocked: boolean
  onImageError: () => void
  onBack: () => void
  bottomLeftAction?: ReactNode
}) {
  return (
    <div className="scene-stage relative isolate flex h-[34dvh] min-h-[13rem] max-h-[19rem] shrink-0 flex-col bg-[var(--background)]">
      <img
        key={imageAttempt}
        src={resolveGameImage(sceneImage)}
        alt=""
        onError={onImageError}
        className="absolute inset-0 -z-20 size-full object-cover object-top"
      />
      <div className="scene-scrim pointer-events-none absolute inset-0 -z-10" />
      <header className="relative px-14 pt-[max(1.25rem,env(safe-area-inset-top)+0.5rem)] text-center">
        <div className="absolute left-3">
          <BackButton className="size-11" disabled={blocked} onBack={onBack} />
        </div>
        <Text as="h1" variant="headline-lg" className="uppercase">
          {title}
        </Text>
      </header>
      {bottomLeftAction && (
        <div className="absolute bottom-3 left-3">{bottomLeftAction}</div>
      )}
    </div>
  )
}
