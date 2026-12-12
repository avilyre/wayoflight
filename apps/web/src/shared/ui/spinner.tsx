import { LoaderCircle } from 'lucide-react'
import { cn } from '@/shared/lib/cn'

export function Spinner({ className }: { className?: string }) {
  return (
    <LoaderCircle
      aria-hidden="true"
      data-slot="spinner"
      className={cn(
        'size-5 shrink-0 animate-spin text-current motion-reduce:animate-none',
        className,
      )}
    />
  )
}
