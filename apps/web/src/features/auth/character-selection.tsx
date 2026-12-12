import { useEffect, useRef, useState } from 'react'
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

const sessionMarker = 'wayoflight-had-session'

// This tab-local hint controls the expiry message. The server still verifies every session.
function markSession(active: boolean) {
  try {
    const hadSession = sessionStorage.getItem(sessionMarker) === 'yes'
    if (active) sessionStorage.setItem(sessionMarker, 'yes')
    else sessionStorage.removeItem(sessionMarker)
    return hadSession
  } catch {
    return false
  }
}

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

export function SessionError() {
  const error = useRouteError()
  const { revalidate, state } = useRevalidator()
  useEffect(() => {
    showAuthError(error, 'AUTH-05')
  }, [error])
  return (
    <AuthLayout title="Seleção de personagem">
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

export function CharacterSelection() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

  async function logout() {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    try {
      await authRequest<void>('logout', undefined, {})
      markSession(false)
      await navigate('/login', { replace: true })
    } catch (error) {
      showAuthError(error, 'AUTH-07')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <AuthLayout title="Seleção de personagem">
      <div className="flex w-full flex-col gap-3">
        <Button
          type="button"
          className="h-auto min-h-16 w-full flex-col gap-0.5 py-3 disabled:opacity-75"
          size="lg"
          disabled
        >
          <span>Continuar</span>
          <span className="text-sm font-normal">Personagem de exemplo</span>
        </Button>
        <Button
          type="button"
          className="w-full disabled:opacity-75"
          variant="outline"
          size="lg"
          disabled
        >
          Novo personagem
        </Button>
        <Button
          type="button"
          className="mt-3 w-full"
          variant="ghost"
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
