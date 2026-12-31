import { resolveGameImage } from '@/shared/lib/game-images'
import { BackButton } from '@/shared/ui/back-button'
import { Text } from '@/shared/ui/text'
import type { CraftRecipe } from './crafting-api'
import { MarketShelfCarousel } from './market-shelf-carousel'

export function MarketSceneStage({
  title,
  sceneImage,
  imageAttempt,
  tab,
  recipes,
  selectedRecipeId,
  blocked,
  onImageError,
  onBack,
  onSelectRecipe,
}: {
  title: string
  sceneImage: string
  imageAttempt: number
  tab: string
  recipes: readonly CraftRecipe[]
  selectedRecipeId?: string
  blocked: boolean
  onImageError: () => void
  onBack: () => void
  onSelectRecipe: (recipe: CraftRecipe) => void
}) {
  return (
    <div className="exploration-scene relative isolate flex aspect-[4/5] max-h-[51dvh] shrink-0 flex-col bg-[var(--background)]">
      <img
        key={imageAttempt}
        src={resolveGameImage(sceneImage)}
        alt=""
        onError={onImageError}
        className="absolute inset-0 -z-20 size-full object-cover"
      />
      <div className="exploration-scrim pointer-events-none absolute inset-0 -z-10" />
      <header className="relative px-14 pt-[max(2rem,env(safe-area-inset-top)+0.75rem)] text-center">
        <div className="absolute left-3">
          <BackButton className="size-11" disabled={blocked} onBack={onBack} />
        </div>
        <Text as="h1" variant="headline-lg" className="uppercase">
          {title}
        </Text>
      </header>
      <div className="relative flex min-h-0 flex-1 flex-col justify-end">
        <MarketShelfCarousel
          key={tab}
          recipes={recipes}
          selectedRecipeId={selectedRecipeId}
          disabled={blocked}
          onSelect={onSelectRecipe}
        />
      </div>
    </div>
  )
}
