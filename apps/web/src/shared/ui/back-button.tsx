import { ChevronLeft } from 'lucide-react'
import { Button } from './button'

export function BackButton({
  onBack,
  disabled,
}: {
  onBack: () => void
  disabled?: boolean
}) {
  return (
    <Button
      variant="outline"
      size="icon-lg"
      aria-label="Voltar"
      disabled={disabled}
      onClick={onBack}
    >
      <ChevronLeft className="size-5" aria-hidden="true" />
    </Button>
  )
}
