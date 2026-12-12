import { useNavigate } from 'react-router'
import { Button } from '@/shared/ui/button'
import { OrnamentDivider } from '@/shared/ui/ornament-divider'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'

export function MainMenuScreen() {
  const navigate = useNavigate()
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
          <Text as="h2" variant="headline-md">
            Menu principal
          </Text>
          <Button
            className="w-full"
            size="lg"
            onClick={() => void navigate('/login')}
          >
            Entrar
          </Button>
          <Button
            variant="outline"
            className="w-full"
            size="lg"
            onClick={() => void navigate('/register')}
          >
            Cadastrar
          </Button>
          <Text variant="label-mono" className="mt-2 normal-case">
            v{__APP_VERSION__}
          </Text>
        </Panel>
      </div>
    </main>
  )
}
