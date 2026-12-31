import { useNavigate } from 'react-router'
import { Button } from '@/shared/ui/button'
import { OrnamentDivider } from '@/shared/ui/ornament-divider'
import { MainMenuRingRedesign } from './main-menu-ring-redesign'

export function MainMenuScreenRedesign() {
  const navigate = useNavigate()

  return (
    <main className="page-canvas grid min-h-svh place-items-center pt-[max(2rem,env(safe-area-inset-top))] pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))]">
      <div className="flex w-full max-w-[21.5rem] flex-col items-center text-center">
        <MainMenuRingRedesign />

        <h1 className="mt-4 font-[family-name:var(--font-display)] text-[clamp(1.75rem,7vw,2.125rem)] leading-tight font-extrabold tracking-[0.02em] text-[var(--gold-primary)] uppercase">
          Caminho da Luz
        </h1>

        <div className="mt-3">
          <OrnamentDivider />
        </div>

        <h2 className="mt-4 font-[family-name:var(--font-display)] text-[1.0625rem] leading-snug font-semibold tracking-[0.06em] text-[var(--text-heading)] uppercase">
          Menu principal
        </h2>

        <div className="mt-5 flex w-full flex-col gap-3.5">
          <Button
            variant="solid"
            size="xl"
            className="w-full"
            onClick={() => void navigate('/login')}
          >
            Entrar
          </Button>
          <Button
            variant="outline"
            size="xl"
            className="w-full"
            onClick={() => void navigate('/register')}
          >
            Cadastrar
          </Button>
        </div>

        <p className="mt-6 font-[family-name:var(--font-mono)] text-xs tracking-wider text-[var(--text-secondary)]">
          v{__APP_VERSION__}
        </p>
      </div>
    </main>
  )
}
