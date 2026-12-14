import type { ComponentPropsWithoutRef } from 'react'
import { cva } from 'class-variance-authority'
import { Button } from './button'
import { cn } from '@/shared/lib/cn'

const buttonSize = cva('', {
  variants: {
    size: {
      medium: 'size-11',
      large: 'size-12',
      responsive: 'size-11 min-[375px]:size-12',
    },
  },
})
const imageSize = {
  medium: 'size-7',
  large: 'size-8',
  responsive: 'size-7 min-[375px]:size-8',
} as const

interface ImageActionButtonProps extends Omit<
  ComponentPropsWithoutRef<'button'>,
  'children' | 'aria-label'
> {
  image: string
  label: string
  size?: 'medium' | 'large' | 'responsive'
}

export function ImageActionButton({
  image,
  label,
  size = 'large',
  className,
  ...props
}: ImageActionButtonProps) {
  return (
    <Button
      {...props}
      variant="outline"
      size="icon-lg"
      aria-label={label}
      title={label}
      className={cn(
        'rounded-full bg-[var(--panel-muted)] p-0 hover:bg-[var(--panel-background-alt)] active:bg-[var(--surface-recessed)]',
        buttonSize({ size }),
        className,
      )}
    >
      <img
        src={image}
        alt=""
        draggable={false}
        className={cn('shrink-0 object-contain', imageSize[size])}
      />
    </Button>
  )
}
