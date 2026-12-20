import { toast } from 'sonner'

import type { Character, ItemAction } from '@/shared/lib/character'
export type { Character } from '@/shared/lib/character'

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
  'INV-01': 'Solicitação de inventário inválida.',
  'INV-02': 'Este item não está disponível.',
  'INV-03': 'O inventário mudou. Confira os itens e tente novamente.',
  'INV-04': 'A quantidade disponível é insuficiente.',
  'INV-05': 'Ação indisponível para este item.',
  'INV-06': 'Sua vida já está cheia.',
  'INV-07': 'Desequipe o item antes de descartá-lo.',
  'INV-08': 'A mochila está cheia.',
  'INV-09': 'Não foi possível atualizar o inventário.',
  'INV-11': 'Seu personagem atingiu o nível máximo.',
  'INV-12':
    'Selecione apenas a experiência necessária para atingir o nível máximo.',
  'INV-10': 'Selecione apenas a quantidade necessária para recuperar a vida.',
  'INV-13': 'Ação indisponível durante a batalha.',
  'CHAR-10': 'Não foi possível conectar ao servidor.',
}

export class CharacterError extends Error {
  constructor(public readonly code: string) {
    super(code)
  }
}

export function characterErrorFeedback(error: unknown, fallback = 'CHAR-05') {
  const code =
    error instanceof CharacterError && messages[error.code]
      ? error.code
      : fallback
  return {
    code,
    message: messages[code] ?? 'Não foi possível concluir a solicitação.',
  }
}

export function showCharacterError(error: unknown, fallback = 'CHAR-05') {
  const { code, message } = characterErrorFeedback(error, fallback)
  toast.error(message, { description: code, id: code })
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

export function updateInventory(
  action: ItemAction,
  character: Character,
  entryId: string,
  quantity?: number,
) {
  return characterRequest<{ character: Character }>(
    `/me/inventory/${action}`,
    'INV-09',
    undefined,
    {
      characterId: character.id,
      revision: character.inventoryRevision,
      entryId,
      ...((action === 'use' || action === 'discard') && { quantity }),
    },
  )
}
