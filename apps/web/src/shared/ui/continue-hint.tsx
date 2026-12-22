import { Separator } from './separator'
import { Text } from './text'

export function ContinueHint({
  onContinue,
  disabled,
}: {
  onContinue: () => void
  disabled: boolean
}) {
  return (
    <button
      type="button"
      data-feedback-focus
      className="mt-6 flex min-h-11 w-full items-center gap-3 rounded-sm opacity-60 focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
      onClick={onContinue}
      disabled={disabled}
    >
      <Separator className="min-w-0 flex-1" />
      <Text
        as="span"
        variant="body-sm"
        tone="primary"
        className="whitespace-nowrap"
      >
        Toque para continuar
      </Text>
      <Separator className="min-w-0 flex-1" />
    </button>
  )
}
