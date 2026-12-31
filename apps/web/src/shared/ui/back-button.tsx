import type { Ref } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Button } from './button'

export function BackButton({
  onBack,
  disabled,
  className,
  ref,
}: {
  onBack: () => void
  disabled?: boolean
  className?: string
  ref?: Ref<HTMLButtonElement>
}) {
  return (
    <Button
      ref={ref}
      variant="outline"
      size="icon-lg"
      className={className}
      aria-label="Voltar"
      disabled={disabled}
      onClick={onBack}
    >
      <ChevronLeft className="size-5" aria-hidden="true" />
    </Button>
  )
}
