import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import process from 'node:process'
import { expect, test, type Page } from '@playwright/test'

const password = 'travel123'

async function capture(page: Page, name: string) {
  if (process.env.AUTH_SCREENSHOTS) {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({
      path: resolve(process.env.AUTH_SCREENSHOTS, `${name}.png`),
      animations: 'disabled',
    })
  }
}

test('registers, logs in, restores a session and logs out on mobile', async ({
  page,
}) => {
  const username = `player_${randomBytes(4).toString('hex')}`
  await page.goto('/')
  await expect(page).toHaveURL(/\/welcome$/)
  await capture(page, 'welcome-mobile')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await capture(page, 'login-mobile')
  const back = page.getByRole('button', { name: 'Voltar' })
  await expect(back).toHaveCSS('width', '40px')
  await expect(back).toHaveCSS('height', '40px')
  await back.click()
  await expect(page).toHaveURL(/\/welcome$/)
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  await back.click()
  await expect(page).toHaveURL(/\/welcome$/)
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  await expect(page).toHaveURL(/\/register$/)
  await capture(page, 'register-mobile')
  if (process.env.AUTH_SCREENSHOTS) {
    await page.evaluate(async () => {
      if (document.fullscreenElement) await document.exitFullscreen()
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await capture(page, 'register-desktop')
    await page.setViewportSize({ width: 375, height: 812 })
  }
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  await expect(page.getByText('Informe seu usuário.')).toBeVisible()
  await expect(page.getByLabel('Nome de usuário')).toBeFocused()
  await capture(page, 'register-field-error')
  await page.getByLabel('Nome de usuário').fill(username)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByLabel('Confirmação de senha').fill(password)
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Conta criada com sucesso.')).toBeVisible()
  await capture(page, 'registration-success')
  await page.getByLabel('Nome de usuário').fill(username)
  await page.getByLabel('Senha', { exact: true }).fill('wrong123')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('Usuário ou senha inválidos.')).toBeVisible()
  await expect(page.getByText('AUTH-01', { exact: true })).toBeVisible()
  await capture(page, 'login-error')
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/\/character-selection$/)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Caminho da Luz' }),
  ).toBeVisible()
  await expect(
    page.getByText('Seleção de personagem', { exact: true }),
  ).toHaveCount(0)
  const continueButton = page.getByRole('button', {
    name: 'Continuar',
    exact: true,
  })
  const newCharacter = page.getByRole('button', {
    name: 'Novo personagem',
    exact: true,
  })
  const logoutButton = page.getByRole('button', { name: 'Sair', exact: true })
  await expect(continueButton).toBeDisabled()
  await expect(newCharacter).toBeDisabled()
  await expect(logoutButton).toBeEnabled()
  await expect(continueButton).toHaveAttribute('data-variant', 'solid')
  await expect(continueButton).toHaveCSS('height', '48px')
  await expect(newCharacter).toHaveAttribute('data-variant', 'outline')
  await expect(logoutButton).toHaveAttribute('data-variant', 'outline')
  await expect(logoutButton).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await capture(page, 'character-selection-mobile')
  await page.setViewportSize({ width: 1440, height: 900 })
  await capture(page, 'character-selection-desktop')
  let releaseLogout!: () => void
  const logoutPending = new Promise<void>((resolve) => {
    releaseLogout = resolve
  })
  await page.route(
    '**/api/auth/logout',
    async (route) => {
      await logoutPending
      await route.continue()
    },
    { times: 1 },
  )
  await logoutButton.click()
  try {
    const signingOut = page.getByRole('button', { name: 'Saindo' })
    await expect(signingOut).toBeDisabled()
    await expect(signingOut.locator('[data-slot="spinner"]')).toBeVisible()
  } finally {
    releaseLogout()
  }
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/character-selection')
  await expect(page).toHaveURL(/\/login$/)
})

test('redirects an unauthenticated direct visit to login', async ({ page }) => {
  await page.goto('/character-selection')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Sessão expirada. Entre novamente.')).toHaveCount(
    0,
  )
})

test('shows a rotating spinner and blocks actions until login responds', async ({
  page,
}) => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  let requests = 0
  await page.route('**/api/auth/login', async (route) => {
    requests++
    await pending
    await route.fulfill({ status: 401, json: { error: { code: 'AUTH-01' } } })
  })
  await page.goto('/login')
  await page.getByLabel('Nome de usuário').fill('traveler')
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()

  const submitting = page.getByRole('button', { name: 'Entrando' })
  const spinner = submitting.locator('[data-slot="spinner"]')
  const back = page.getByRole('button', { name: 'Voltar' })
  try {
    await expect(submitting).toBeDisabled()
    await expect(back).toBeDisabled()
    await expect(spinner).toBeVisible()
    await expect(spinner).toHaveCSS('animation-name', 'spin')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(spinner).toHaveCSS('animation-name', 'none')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect.poll(() => requests).toBe(1)
    // Clear credentials before capturing the pending UI.
    await page
      .getByLabel('Senha', { exact: true })
      .evaluate((input: HTMLInputElement) => {
        input.value = ''
      })
    await capture(page, 'login-loading-mobile')
  } finally {
    release()
  }

  await expect(page.getByText('AUTH-01', { exact: true })).toBeVisible()
  await expect(back).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeEnabled()
  await expect(spinner).toHaveCount(0)
})
