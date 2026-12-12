import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import process from 'node:process'
import { expect, test } from '@playwright/test'

const password = 'a long browser test password'

test('registers, logs in, restores a session and logs out on mobile', async ({
  page,
}) => {
  const username = `player_${randomBytes(4).toString('hex')}`
  const capture = async (name: string) => {
    if (process.env.AUTH_SCREENSHOTS) {
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({
        path: resolve(process.env.AUTH_SCREENSHOTS, `${name}.png`),
        animations: 'disabled',
      })
    }
  }

  await page.goto('/')
  await expect(page).toHaveURL(/\/welcome$/)
  await page.getByRole('link', { name: 'Cadastrar' }).click()
  await expect(page).toHaveURL(/\/register$/)
  await capture('register-mobile')
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  await expect(page.getByText('Informe seu usuário.')).toBeVisible()
  await expect(page.getByLabel('Nome de usuário')).toBeFocused()
  await capture('register-field-error')
  await page.getByLabel('Nome de usuário').fill(username)
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByLabel('Confirmação de senha').fill(password)
  await page.getByRole('button', { name: 'Cadastrar' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Conta criada com sucesso.')).toBeVisible()
  await capture('registration-success')
  await page.getByLabel('Nome de usuário').fill(username)
  await page.getByLabel('Senha', { exact: true }).fill('incorrect password')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('Usuário ou senha inválidos.')).toBeVisible()
  await expect(page.getByText('AUTH-01', { exact: true })).toBeVisible()
  await capture('login-error')
  await page.getByLabel('Senha', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/\/character-selection$/)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Seleção de personagem' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Continuar.*Personagem de exemplo/ }),
  ).toBeDisabled()
  await expect(
    page.getByRole('button', { name: 'Novo personagem' }),
  ).toBeDisabled()
  await capture('character-selection-mobile')
  await page.setViewportSize({ width: 1440, height: 900 })
  await capture('character-selection-desktop')
  await page.getByRole('button', { name: 'Sair' }).click()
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
