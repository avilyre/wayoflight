import { expect, test } from '@playwright/test'

test('enters fullscreen from a direct route and respects manual exit', async ({
  page,
}) => {
  const isFullscreen = () =>
    page.evaluate(() => document.fullscreenElement === document.documentElement)

  await page.goto('/login')
  expect(await isFullscreen()).toBe(false)
  await page.getByRole('button', { name: 'Voltar' }).click()
  await expect(page).toHaveURL(/\/welcome$/)
  await expect.poll(isFullscreen).toBe(true)

  await page.evaluate(() => document.exitFullscreen())
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(await isFullscreen()).toBe(false)
})
