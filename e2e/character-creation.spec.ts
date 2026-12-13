import { randomBytes } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('creates, restores, cancels, and replaces a character', async ({
  page,
}) => {
  const username = `hero_${randomBytes(6).toString('hex')}`
  const password = 'travel123'
  const registration = await page.request.post('/api/auth/register', {
    headers: {
      origin: new URL(test.info().project.use.baseURL!).origin,
    },
    data: { username, password, passwordConfirmation: password },
  })
  expect(registration.status()).toBe(201)
  const login = await page.request.post('/api/auth/login', {
    headers: { origin: new URL(test.info().project.use.baseURL!).origin },
    data: { username, password },
  })
  expect(login.status()).toBe(200)

  await page.goto('/character-selection')
  const openCreation = () =>
    page.getByRole('button', { name: 'Novo personagem' }).click()
  const advance = () => page.getByRole('button', { name: 'Avançar' }).click()
  const create = () =>
    page.getByRole('button', { name: 'Criar personagem' }).click()
  const name = page.getByRole('textbox', { name: 'Nome do personagem' })

  await openCreation()
  const body = page.getByRole('img', {
    name: 'Personagem masculino de corpo inteiro',
  })
  await expect(body).toBeVisible()
  await expect
    .poll(() => body.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBe(522)
  await advance()
  await expect(
    page.getByRole('heading', { name: 'Nome e atributos' }),
  ).toBeVisible()
  await name.fill('João')
  await create()
  await expect(page.getByRole('alert')).toHaveText(
    'Use apenas letras sem acentos ou espaços.',
  )
  await page.getByRole('button', { name: 'Gerar nome aleatório' }).click()
  await expect(name).toHaveValue(/^[A-Za-z]{3,20}$/)
  const chosen = await name.inputValue()
  await page.getByRole('button', { name: 'Voltar' }).click()
  await advance()
  await expect(name).toHaveValue(chosen)
  await create()
  await expect(page).toHaveURL(/character-selection$/)
  await expect(page.getByText(chosen, { exact: true })).toBeVisible()
  const before = (await (await page.request.get('/api/characters/me')).json())
    .character
  await page.reload()
  await expect(page.getByText(chosen, { exact: true })).toBeVisible()

  await openCreation()
  await advance()
  await name.fill(chosen)
  await create()
  const modal = page.getByRole('dialog', { name: 'Substituir personagem?' })
  await expect(modal).toBeVisible()
  await expect(modal.getByRole('button', { name: 'Cancelar' })).toBeFocused()
  await expect(modal).not.toContainText(chosen)
  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()
  await expect(name).toHaveValue(chosen)
  expect(
    (await (await page.request.get('/api/characters/me')).json()).character.id,
  ).toBe(before.id)
  await create()
  await page.mouse.click(4, 4)
  await expect(modal).toBeHidden()
  await create()
  await modal.getByRole('button', { name: 'Substituir' }).click()
  await expect(page).toHaveURL(/character-selection$/)
  expect(
    (await (await page.request.get('/api/characters/me')).json()).character.id,
  ).not.toBe(before.id)
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeDisabled()
})
