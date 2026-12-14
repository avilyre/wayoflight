import { useEffect, type ReactNode } from 'react'
import {
  redirect,
  useNavigate,
  useRevalidator,
  useRouteError,
  type LoaderFunctionArgs,
} from 'react-router'
import { Button } from '@/shared/ui/button'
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

export function CharacterSelection({ summary }: { summary?: ReactNode }) {
  const navigate = useNavigate()
  const { busy, logout } = useLogout()

  return (
    <AuthLayout>
      <div className="flex w-full flex-col gap-3">
        {summary}
        <Button
          type="button"
          className="w-full"
          variant={summary ? 'outline' : 'solid'}
          size="lg"
          onClick={() => void navigate('/character-creation')}
        >
          Novo personagem
        </Button>
        <Button
          type="button"
          className="w-full"
          variant="outline"
          size="lg"
          onClick={logout}
          loading={busy}
          loadingLabel="Saindo"
        >
          Sair
        </Button>
      </div>
    </AuthLayout>
  )
}
