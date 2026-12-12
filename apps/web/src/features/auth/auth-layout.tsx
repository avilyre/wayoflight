import type { ReactNode } from 'react'
import { OrnamentDivider } from '@/shared/ui/ornament-divider'

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh place-items-center px-6 py-8">
      <div className="flex w-full max-w-xs flex-col items-center gap-5">
        <h1 className="font-[family-name:var(--font-display)] text-[clamp(1.5rem,6vw,2rem)] font-extrabold text-[var(--gold-primary)] uppercase">
          Caminho da Luz
        </h1>
        <OrnamentDivider />
        {children}
      </div>
    </main>
  )
}
