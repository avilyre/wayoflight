import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { OrnamentDivider } from '@/shared/ui/ornament-divider'
import { useLogout } from '../use-logout'

export function CharacterSelectionRedesign({
  card,
  hasCharacter,
}: {
  card?: ReactNode
  hasCharacter: boolean
}) {
  const navigate = useNavigate()
  const { busy, logout } = useLogout()

  return (
    <main className="page-canvas grid min-h-svh place-items-center px-6 py-10">
      <div className="flex w-full max-w-[21.5rem] flex-col items-center">
        <header className="flex flex-col items-center gap-3 text-center">
          <h1 className="font-[family-name:var(--font-display)] text-[clamp(1.625rem,6.5vw,2rem)] leading-tight font-extrabold tracking-[0.03em] text-[var(--gold-primary)] uppercase">
            Caminho da Luz
          </h1>
          <OrnamentDivider />
          <p className="mt-1 font-[family-name:var(--font-display)] text-[0.9375rem] font-semibold tracking-[0.08em] text-[var(--text-heading)] uppercase">
            Selecionar personagem
          </p>
        </header>

        <div
          className={cn(
            'flex w-full flex-col gap-3.5',
            hasCharacter ? 'mt-16' : 'mt-8',
          )}
        >
          {card}
          {hasCharacter && (
            <Button
              variant="outline"
              size="xl"
              className="mt-2.5 w-full gap-2.5"
              onClick={() => void navigate('/character-creation')}
            >
              <Plus aria-hidden="true" className="size-4.5" strokeWidth={2} />
              <span>Novo personagem</span>
            </Button>
          )}
          <Button
            variant="outline"
            size="xl"
            className={cn('w-full', !hasCharacter && 'mt-2.5')}
            onClick={logout}
            loading={busy}
            loadingLabel="Saindo"
          >
            Sair
          </Button>
        </div>
      </div>
    </main>
  )
}
