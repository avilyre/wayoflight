import { BackButton } from './back-button'
import { Text } from './text'

export function PageHeader({
  onBack,
  disabled,
}: {
  onBack: () => void
  disabled?: boolean
}) {
  return (
    <header className="flex w-full max-w-sm items-center gap-3">
      <BackButton onBack={onBack} disabled={disabled} />
      <Text variant="body-lg" tone="secondary" className="font-medium">
        Voltar
      </Text>
    </header>
  )
}
