import { BrandScreen } from '@/shared/layouts/brand-screen'
import { ActivityDots } from '@/shared/ui/activity-dots'
import { LoadingBar } from '@/shared/ui/loading-bar'
import { Text } from '@/shared/ui/text'

export function LoadingScreen() {
  return (
    <BrandScreen>
      <div
        role="status"
        aria-label="Carregando jogo"
        className="flex w-full flex-col items-center gap-4 py-2"
      >
        <Text as="p" variant="label-mono" tone="secondary">
          Carregando…
        </Text>
        <LoadingBar />
        <ActivityDots className="mt-1" />
      </div>
    </BrandScreen>
  )
}
