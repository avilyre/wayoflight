export class CharacterError extends Error {
  constructor(public readonly code: string) {
    super(code)
  }
}

export async function characterRequest<T>(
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
