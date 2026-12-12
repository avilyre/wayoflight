export interface User {
  id: string
  username: string
}

export class AuthError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly fields: Record<string, string> = {},
  ) {
    super(code)
  }
}

export async function authRequest<T>(
  path: 'register' | 'login' | 'session' | 'logout',
  signal?: AbortSignal,
  body?: object,
) {
  let response: Response
  try {
    response = await fetch(`/api/auth/${path}`, {
      credentials: 'same-origin',
      ...(signal ? { signal } : {}),
      ...(body
        ? {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          }
        : {}),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new AuthError('AUTH-03', 0)
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const code: unknown = body?.error?.code
    const fallback =
      path === 'register'
        ? 'AUTH-04'
        : path === 'logout'
          ? 'AUTH-07'
          : 'AUTH-05'
    throw new AuthError(
      typeof code === 'string' && /^AUTH-\d{2}$/.test(code) ? code : fallback,
      response.status,
      body?.error?.fields,
    )
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}
