import { BrandScreen } from '@/shared/layouts/brand-screen'
import { ActivityDots } from '@/shared/ui/activity-dots'
import { Text } from '@/shared/ui/text'

export function LoadingScreen() {
  return (
    <BrandScreen>
      <div className="flex w-full flex-col items-center gap-5 py-2">
        <Text as="p" role="status" variant="label-mono" tone="secondary">
          Carregando
        </Text>
        <ActivityDots />
      </div>
    </BrandScreen>
  )
}
