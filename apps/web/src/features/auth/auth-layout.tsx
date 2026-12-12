import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { OrnamentDivider } from '@/shared/ui/ornament-divider'
import { Text } from '@/shared/ui/text'

export function AuthLayout({
  title,
  children,
  showBack = true,
}: {
  title: string
  children: ReactNode
  showBack?: boolean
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
        {showBack && (
          <Link
            className="self-center rounded-sm p-1 text-sm text-[var(--text-secondary)] underline underline-offset-4 focus-visible:outline"
            to="/welcome"
          >
            Voltar ao menu
          </Link>
        )}
      </div>
    </main>
  )
}
