import type { ReactNode } from 'react'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'

export function PageLayout({
  title,
  header,
  compact = false,
  visuallyHideTitle = false,
  children,
}: {
  title: string
  header?: ReactNode
  compact?: boolean
  visuallyHideTitle?: boolean
  children: ReactNode
}) {
  return (
    <main className="flex min-h-svh flex-col items-center overflow-y-auto px-6 py-8">
      {header}
      <Panel
        variant="transparent"
        className={`${compact ? 'mt-5 max-w-sm' : 'mt-16 max-w-xs'} flex w-full flex-col gap-3 pt-0`}
      >
        <Text
          as="h1"
          variant="headline-md"
          className={visuallyHideTitle ? 'sr-only' : 'text-left uppercase'}
        >
          {title}
        </Text>
        {children}
      </Panel>
    </main>
  )
}
