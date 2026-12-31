import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { AuthError, authRequest, type User } from './auth-api'
import { showAuthError } from './auth-feedback'
import { PageLayout } from '@/shared/layouts/page-layout'
import { PageHeader } from '@/shared/ui/page-header'

const minPasswordLength = 6
const maxPasswordLength = 16

const fieldNames = ['username', 'password', 'passwordConfirmation'] as const
type FieldName = (typeof fieldNames)[number]
type Errors = Partial<Record<FieldName, string>>

const fieldMessages: Record<FieldName, Record<string, string>> = {
  username: {
    required: 'Informe seu usuário.',
    length: 'Use de 3 a 24 caracteres.',
    format: 'Use letras, números e sublinhado.',
    unavailable: 'Usuário indisponível.',
  },
  password: {
    required: 'Informe sua senha.',
    minLength: `Use pelo menos ${minPasswordLength} caracteres.`,
    maxLength: `Use no máximo ${maxPasswordLength} caracteres.`,
  },
  passwordConfirmation: {
    required: 'Confirme sua senha.',
    mismatch: 'As senhas não coincidem.',
  },
}

export function AuthForm({ register = false }: { register?: boolean }) {
  const navigate = useNavigate()
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)

  function report(form: HTMLFormElement, problems: Record<string, string>) {
    const messages: Errors = {}
    for (const name of fieldNames) {
      const reason = problems[name]
      if (reason) messages[name] = fieldMessages[name][reason]
    }
    const first = fieldNames.find((name) => messages[name])
    if (!first) return false
    setErrors(messages)
    const input = form.elements.namedItem(first)
    if (input instanceof HTMLInputElement) input.focus()
    return true
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    const form = event.currentTarget
    const data = new FormData(form)
    const username = String(data.get('username') ?? '').trim()
    const password = String(data.get('password') ?? '')
    const passwordConfirmation = String(data.get('passwordConfirmation') ?? '')
    const problems: Record<string, string> = {}
    if (!username) problems.username = 'required'
    else if (username.length < 3 || username.length > 24)
      problems.username = 'length'
    else if (!/^[a-zA-Z0-9_]+$/.test(username)) problems.username = 'format'
    const length = [...password].length
    if (!length) problems.password = 'required'
    else if (length > maxPasswordLength) problems.password = 'maxLength'
    else if (length < minPasswordLength) problems.password = 'minLength'
    if (register && !passwordConfirmation)
      problems.passwordConfirmation = 'required'
    else if (register && password !== passwordConfirmation)
      problems.passwordConfirmation = 'mismatch'
    if (report(form, problems)) return

    submitting.current = true
    setErrors({})
    setBusy(true)
    try {
      await authRequest<{ user: User }>(
        register ? 'register' : 'login',
        undefined,
        {
          username,
          password,
          ...(register ? { passwordConfirmation } : {}),
        },
      )
      if (register) toast.success('Conta criada com sucesso.')
      await navigate(register ? '/login' : '/character-selection', {
        replace: true,
      })
    } catch (error) {
      if (!(error instanceof AuthError && report(form, error.fields))) {
        showAuthError(error, register ? 'AUTH-04' : 'AUTH-05')
      }
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  const fields = [
    {
      name: 'username',
      label: 'Nome de usuário',
      autocomplete: 'username',
      type: 'text',
      placeholder: 'Digite seu nome de usuário...',
    },
    {
      name: 'password',
      label: 'Senha',
      autocomplete: register ? 'new-password' : 'current-password',
      type: 'password',
      placeholder: register
        ? `De ${minPasswordLength} a ${maxPasswordLength} caracteres`
        : 'Digite sua senha...',
    },
    ...(register
      ? [
          {
            name: 'passwordConfirmation',
            label: 'Confirmação de senha',
            autocomplete: 'new-password',
            type: 'password',
            placeholder: 'Digite sua senha novamente...',
          } as const,
        ]
      : []),
  ] as const

  return (
    <PageLayout
      title={register ? 'Cadastrar' : 'Entrar'}
      header={
        <PageHeader disabled={busy} onBack={() => void navigate('/welcome')} />
      }
    >
      <form
        className="flex w-full flex-col gap-3"
        onSubmit={submit}
        noValidate
        aria-busy={busy}
      >
        {fields.map(({ name, label, autocomplete, type, placeholder }) => (
          <div key={name} className="space-y-1.5">
            <label
              htmlFor={name}
              className="block text-sm text-[var(--text-secondary)]"
            >
              {label}
            </label>
            <Input
              name={name}
              id={name}
              type={type}
              placeholder={placeholder}
              autoComplete={autocomplete}
              autoCapitalize={type === 'text' ? 'none' : undefined}
              spellCheck={false}
              required
              readOnly={busy}
              aria-invalid={Boolean(errors[name])}
              aria-describedby={errors[name] ? `${name}-error` : undefined}
              className="rounded-full aria-invalid:border-[var(--error-border)]"
              onChange={() =>
                setErrors((previous) => {
                  if (
                    !previous[name] &&
                    !(name === 'password' && previous.passwordConfirmation)
                  )
                    return previous
                  return {
                    ...previous,
                    [name]: undefined,
                    ...(name === 'password'
                      ? { passwordConfirmation: undefined }
                      : {}),
                  }
                })
              }
            />
            {errors[name] && (
              <p
                id={`${name}-error`}
                className="text-sm text-[var(--error-text)]"
                role="alert"
              >
                {errors[name]}
              </p>
            )}
          </div>
        ))}
        <Button
          className="mt-5 w-full"
          type="submit"
          size="lg"
          loading={busy}
          loadingLabel={register ? 'Cadastrando' : 'Entrando'}
        >
          {register ? 'Cadastrar' : 'Entrar'}
        </Button>
      </form>
    </PageLayout>
  )
}
