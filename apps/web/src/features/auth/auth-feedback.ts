import { toast } from 'sonner'
import { AuthError } from './auth-api'

const messages: Record<string, string> = {
  'AUTH-01': 'Usuário ou senha inválidos.',
  'AUTH-02': 'Muitas tentativas. Aguarde alguns minutos.',
  'AUTH-03': 'Não foi possível conectar ao servidor.',
  'AUTH-04': 'Não foi possível criar sua conta.',
  'AUTH-05': 'Não foi possível entrar.',
  'AUTH-06': 'Sessão expirada. Entre novamente.',
  'AUTH-07': 'Não foi possível sair.',
  'AUTH-08': 'Confira os dados informados.',
  'AUTH-09': 'Usuário indisponível.',
  'AUTH-10': 'Solicitação não autorizada.',
}

export function showAuthError(error: unknown, fallback: string) {
  const code =
    error instanceof AuthError && messages[error.code] ? error.code : fallback
  toast.error(messages[code], { description: code, id: code })
}
