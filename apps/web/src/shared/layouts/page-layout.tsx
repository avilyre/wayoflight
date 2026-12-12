import type { ReactNode } from 'react'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'

export function PageLayout({
  title,
  header,
  children,
}: {
  title: string
  header?: ReactNode
  children: ReactNode
}) {
  return (
    <main className="flex min-h-svh flex-col items-center overflow-y-auto px-6 py-8">
      {header}
      <Panel
        variant="transparent"
        className="mt-16 flex w-full max-w-xs flex-col gap-3 pt-0"
      >
        <Text as="h1" variant="headline-md" className="text-left uppercase">
          {title}
        </Text>
        {children}
      </Panel>
    </main>
  )
}
