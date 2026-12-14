import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { authRequest } from './auth-api'
import { getAuthFeedback, showAuthError } from './auth-feedback'
import { markSession } from './session-marker'

export function useLogout({ inlineError = false } = {}) {
  const navigate = useNavigate()
  const submitting = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ReturnType<typeof getAuthFeedback>>()

  async function logout() {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setError(undefined)
    try {
      await authRequest<void>('logout', undefined, {})
      markSession(false)
      await navigate('/login', { replace: true })
    } catch (cause) {
      if (inlineError) setError(getAuthFeedback(cause, 'AUTH-07'))
      else showAuthError(cause, 'AUTH-07')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return { busy, error, logout }
}
