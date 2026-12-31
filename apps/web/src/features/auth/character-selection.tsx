import { Plus } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import {
  redirect,
  useNavigate,
  useRevalidator,
  useRouteError,
  type LoaderFunctionArgs,
} from 'react-router'
import { cn } from '@/shared/lib/cn'
import { Button } from '@/shared/ui/button'
import { OrnamentDivider } from '@/shared/ui/ornament-divider'
import { AuthError, authRequest, type User } from './auth-api'
import { showAuthError } from './auth-feedback'
import { AuthLayout } from './auth-layout'
import { markSession } from './session-marker'
import { useLogout } from './use-logout'

export async function requireSession({ request }: LoaderFunctionArgs) {
  try {
    const session = await authRequest<{ user: User }>('session', request.signal)
    markSession(true)
    return session
  } catch (error) {
    if (error instanceof AuthError && error.status === 401) {
      if (markSession(false))
        showAuthError(new AuthError('AUTH-06', 401), 'AUTH-06')
      return redirect('/login')
    }
    throw error
  }
}

function reportSessionError(error: unknown) {
  showAuthError(error, 'AUTH-05')
}

export function SessionError({
  report = reportSessionError,
}: {
  report?: (error: unknown) => void
}) {
  const error = useRouteError()
  const { revalidate, state } = useRevalidator()
  useEffect(() => {
    report(error)
  }, [error, report])
  return (
    <AuthLayout>
      <Button
        type="button"
        size="lg"
        className="w-full"
        loading={state === 'loading'}
        loadingLabel="Tentando novamente"
        onClick={() => void revalidate()}
      >
        Tentar novamente
      </Button>
    </AuthLayout>
  )
}

export function CharacterSelection({
  card,
  hasCharacter,
}: {
  card?: ReactNode
  hasCharacter: boolean
}) {
  const navigate = useNavigate()
  const { busy, logout } = useLogout()

  return (
    <main className="grid min-h-svh place-items-center pt-[max(2.5rem,env(safe-area-inset-top))] pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(2.5rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))]">
      <div className="flex w-full max-w-[21.5rem] flex-col items-center">
        <header className="flex flex-col items-center gap-3 text-center">
          <h1 className="font-[family-name:var(--font-display)] text-[clamp(1.625rem,6.5vw,2rem)] leading-tight font-extrabold tracking-[0.03em] text-[var(--gold-primary)] uppercase">
            Caminho da Luz
          </h1>
          <OrnamentDivider />
          <h2 className="mt-1 font-[family-name:var(--font-display)] text-[0.9375rem] font-semibold tracking-[0.08em] text-[var(--text-heading)] uppercase">
            Selecionar personagem
          </h2>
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
