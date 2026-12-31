import { cn } from '@/shared/lib/cn'

export function SectionLabel({
  as: Tag = 'p',
  id,
  children,
  className,
}: {
  as?: 'p' | 'h2'
  id?: string
  children: string
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <Tag
        id={id}
        className="shrink-0 font-[family-name:var(--font-body)] text-[0.8125rem] leading-none font-medium tracking-[0.16em] text-[var(--text-tertiary)] uppercase"
      >
        {children}
      </Tag>
      <span aria-hidden="true" className="section-line block h-px flex-1" />
    </div>
  )
}
