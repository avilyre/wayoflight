import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import {
  getAchievements,
  updateAchievements,
  type AchievementState,
} from './achievement-api'
import { useAchievements } from './use-achievements'

vi.mock(import('./achievement-api'), async (importOriginal) => ({
  ...(await importOriginal()),
  getAchievements: vi.fn(),
  updateAchievements: vi.fn(),
}))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

const initial: AchievementState = {
  characterId: 'hero',
  revision: 1,
  achievements: [],
}
const unlocked: AchievementState = {
  ...initial,
  revision: 2,
  achievements: ['first', 'second'].map((id) => ({
    id,
    name: id,
    image: '',
    description: 'Descrição da conquista.',
    unlockedAt: '2026-01-01T00:00:00.000Z',
    acknowledged: false,
    equippedSlot: null,
  })),
}

function renderAchievements() {
  return renderHook(
    ({ revision }) => useAchievements(initial, revision, vi.fn(), vi.fn()),
    {
      initialProps: { revision: 1 },
    },
  )
}

it('reads pending unlocks once when a gameplay response advances the revision', async () => {
  vi.mocked(getAchievements).mockResolvedValue(unlocked)
  const { result, rerender } = renderAchievements()
  rerender({ revision: 1 })
  expect(getAchievements).not.toHaveBeenCalled()

  rerender({ revision: 2 })
  await waitFor(() =>
    expect(result.current.achievements).toEqual(unlocked.achievements),
  )
  rerender({ revision: 2 })
  expect(getAchievements).toHaveBeenCalledTimes(1)
})

it('refreshes on tab return and ignores snapshots older than a confirmed acknowledgement', async () => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  vi.mocked(getAchievements).mockResolvedValue(unlocked)
  vi.mocked(updateAchievements).mockResolvedValue({
    ...unlocked,
    revision: 3,
    achievements: unlocked.achievements.map((item) => ({
      ...item,
      acknowledged: true,
    })),
  })
  const { result } = renderAchievements()
  const returnToTab = () =>
    document.dispatchEvent(new Event('visibilitychange'))
  returnToTab()
  await waitFor(() =>
    expect(result.current.achievements).toEqual(unlocked.achievements),
  )

  await act(async () => {
    expect(
      await result.current.act({
        action: 'acknowledge',
        achievementIds: ['first', 'second'],
      }),
    ).toBe(true)
  })
  await act(async () => {
    returnToTab()
  })
  expect(getAchievements).toHaveBeenCalledTimes(2)
  expect(result.current.achievements.every((item) => item.acknowledged)).toBe(
    true,
  )
})
