import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/shared/lib/cn'

const textVariants = cva('', {
  variants: {
    variant: {
      hero: 'font-[family-name:var(--font-display)] text-[length:var(--display-hero-size)] leading-[var(--display-hero-line)] font-extrabold tracking-[-0.02em] text-[var(--text-primary)]',
      'headline-lg':
        'font-[family-name:var(--font-display)] text-[length:var(--headline-lg-size)] leading-[var(--headline-lg-line)] font-bold text-[var(--text-primary)]',
      'headline-md':
        'font-[family-name:var(--font-display)] text-[length:var(--headline-md-size)] leading-[var(--headline-md-line)] font-semibold text-[var(--text-primary)]',
      'body-lg':
        'font-[family-name:var(--font-body)] text-[length:var(--body-lg-size)] leading-[var(--body-lg-line)] text-[var(--text-primary)]',
      'body-sm':
        'font-[family-name:var(--font-body)] text-[length:var(--body-sm-size)] leading-[var(--body-sm-line)] text-[var(--text-secondary)]',
      'label-mono':
        'font-[family-name:var(--font-mono)] text-[length:var(--label-mono-size)] leading-[var(--label-mono-line)] tracking-[0.05em] uppercase text-[var(--text-tertiary)]',
    },
    tone: {
      heading: 'text-[var(--text-heading)]',
      primary: 'text-[var(--text-primary)]',
      secondary: 'text-[var(--text-secondary)]',
      tertiary: 'text-[var(--text-tertiary)]',
      inverse: 'text-[var(--text-inverse)]',
      success: 'text-[var(--success)]',
      warning: 'text-[var(--warning)]',
      danger: 'text-[var(--danger)]',
      info: 'text-[var(--info)]',
    },
  },
  defaultVariants: {
    variant: 'body-lg',
    tone: 'primary',
  },
})

type TextProps = React.HTMLAttributes<HTMLElement> &
  VariantProps<typeof textVariants> & {
    as?: 'p' | 'span' | 'h1' | 'h2' | 'h3' | 'label' | 'div'
  }

export function Text({
  as: Comp = 'p',
  className,
  variant,
  tone,
  ...props
}: TextProps) {
  return (
    <Comp
      className={cn(textVariants({ variant, tone }), className)}
      {...props}
    />
  )
}
