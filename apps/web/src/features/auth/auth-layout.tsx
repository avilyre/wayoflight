import type { ReactNode } from 'react'
import { OrnamentDivider } from '@/shared/ui/ornament-divider'
import { Text } from '@/shared/ui/text'

export function AuthLayout({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <main className="grid min-h-svh place-items-center px-6 py-8">
      <div className="flex w-full max-w-xs flex-col items-center gap-5">
        <div className="font-[family-name:var(--font-display)] text-[clamp(1.5rem,6vw,2rem)] font-extrabold text-[var(--gold-primary)] uppercase">
          Caminho da Luz
        </div>
        <OrnamentDivider />
        <Text as="h1" variant="headline-lg">
          {title}
        </Text>
        {children}
      </div>
    </main>
  )
}
