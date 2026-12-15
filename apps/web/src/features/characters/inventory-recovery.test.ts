import { afterEach, expect, it, vi } from 'vitest'
import { CharacterError } from './character-api'
import { recoverInventory } from './inventory-recovery'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

afterEach(() => vi.unstubAllGlobals())

function handlers() {
  return { onSessionExpired: vi.fn(), onCharacterChanged: vi.fn() }
}

it.each([{ id: 'replacement' }, null])(
  'leaves the game when the character changes to %j',
  async (character) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ character })),
    )
    const callbacks = handlers()
    const result = await recoverInventory(
      new CharacterError('INV-03'),
      'original',
      callbacks,
    )
    expect(result).toMatchObject({ feedback: { code: 'INV-03' }, character })
    expect(callbacks.onCharacterChanged).toHaveBeenCalledOnce()
    expect(callbacks.onSessionExpired).not.toHaveBeenCalled()
  },
)

it.each(['command', 'refresh'])(
  'redirects to login when the %s loses authentication',
  async (stage) => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json({ error: { code: 'AUTH-06' } }, { status: 401 }),
      )
    vi.stubGlobal('fetch', fetch)
    const callbacks = handlers()
    await recoverInventory(
      new CharacterError(stage === 'command' ? 'AUTH-06' : 'INV-03'),
      'original',
      callbacks,
    )
    expect(callbacks.onSessionExpired).toHaveBeenCalledOnce()
    expect(fetch).toHaveBeenCalledTimes(stage === 'command' ? 0 : 1)
  },
)

it('returns the command feedback with no replacement snapshot when the refresh also fails', async () => {
  const fetch = vi.fn().mockRejectedValue(new TypeError('Connection lost'))
  vi.stubGlobal('fetch', fetch)
  const callbacks = handlers()
  const result = await recoverInventory(
    new CharacterError('CHAR-10'),
    'original',
    callbacks,
  )
  expect(result.feedback.code).toBe('CHAR-10')
  expect(result).not.toHaveProperty('character')
  expect(fetch).toHaveBeenCalledOnce()
  expect(callbacks.onCharacterChanged).not.toHaveBeenCalled()
  expect(callbacks.onSessionExpired).not.toHaveBeenCalled()
})
