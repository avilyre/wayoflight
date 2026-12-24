import type { ReactNode } from 'react'
import { OrnamentDivider } from '@/shared/ui/ornament-divider'
import { Panel } from '@/shared/ui/panel'

export function BrandScreen({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh place-items-center pt-[max(2rem,env(safe-area-inset-top))] pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))]">
      <div className="flex w-full max-w-md flex-col items-center gap-8 text-center">
        <h1 className="font-[family-name:var(--font-display)] text-[clamp(1.75rem,7vw,var(--display-hero-size))] leading-tight font-extrabold tracking-[-0.02em] text-[var(--gold-primary)] uppercase">
          Caminho da Luz
        </h1>
        <OrnamentDivider />
        <Panel
          variant="transparent"
          className="flex w-full max-w-xs flex-col items-center gap-3 pt-0"
        >
          {children}
        </Panel>
      </div>
    </main>
  )
}
