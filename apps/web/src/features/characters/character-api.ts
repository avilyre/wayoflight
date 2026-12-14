import { toast } from 'sonner'

export interface Character {
  id: string
  name: string
  modelId: string
  level: number
  experience: number
  gold: number
  currentHp: number
  maxHp: number
  strength: number
  defense: number
  speed: number
  inventory: readonly []
}

export interface CreationConfig {
  modelId: string
  initialAttributes: { strength: number; defense: number; speed: number }
  currentCharacterId: string | null
}

const messages: Record<string, string> = {
  'AUTH-06': 'Sessão expirada. Entre novamente.',
  'AUTH-10': 'Solicitação não autorizada.',
  'CHAR-04': 'Seu personagem mudou. Confira e confirme novamente.',
  'CHAR-05': 'Não foi possível carregar o personagem.',
  'CHAR-06': 'Não foi possível criar o personagem.',
  'CHAR-07': 'Não foi possível sugerir um nome. Tente novamente.',
  'CHAR-08': 'Muitas tentativas. Aguarde alguns minutos.',
  'CHAR-10': 'Não foi possível conectar ao servidor.',
}

export class CharacterError extends Error {
  constructor(public readonly code: string) {
    super(code)
  }
}

export function showCharacterError(error: unknown, fallback = 'CHAR-05') {
  const code =
    error instanceof CharacterError && messages[error.code]
      ? error.code
      : fallback
  toast.error(messages[code], { description: code, id: code })
}

async function characterRequest<T>(
  path: string,
  fallback: string,
  signal?: AbortSignal,
  body?: object,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api/characters${path}`, {
      credentials: 'same-origin',
      signal,
      ...(body && {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new CharacterError('CHAR-10')
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new CharacterError(data?.error?.code ?? fallback)
  }
  return response.json() as Promise<T>
}

export const getCharacter = (signal?: AbortSignal) =>
  characterRequest<{ character: Character | null }>('/me', 'CHAR-05', signal)

export const getCreationConfig = (signal?: AbortSignal) =>
  characterRequest<CreationConfig>('/creation', 'CHAR-05', signal)

export const suggestName = (exclude: string) =>
  characterRequest<{ name: string }>(
    `/random-name?${new URLSearchParams({ exclude })}`,
    'CHAR-07',
  )

export const saveCharacter = (
  name: string,
  modelId: string,
  replaceCharacterId: string | null,
) =>
  characterRequest<{ character: Character }>('', 'CHAR-06', undefined, {
    name,
    modelId,
    replaceCharacterId,
  })
