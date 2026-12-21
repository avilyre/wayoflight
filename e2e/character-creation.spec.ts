import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import process from 'node:process'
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

  // Chromium cannot resize a fullscreen window. The fullscreen spec covers that behavior.
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  })
  await page.goto('/character-selection')
  const openCreation = () =>
    page.getByRole('button', { name: 'Novo personagem' }).click()
  const advance = () => page.getByRole('button', { name: 'Avançar' }).click()
  const create = () =>
    page.getByRole('button', { name: 'Criar personagem' }).click()
  const name = page.getByRole('textbox', { name: 'Nome do personagem' })

  await openCreation()
  const body = page.getByRole('img', {
    name: 'Personagem masculino',
  })
  await expect(body).toBeVisible()
  await expect
    .poll(() => body.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBe(522)
  const viewport = page.viewportSize()!
  const reviewDir = process.env.CHARACTER_SCREENSHOTS
  for (const [width, height] of [
    [320, 640],
    [375, 812],
    [430, 932],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const frame = body.locator('..')
    await expect(frame).toHaveCSS('overflow', 'hidden')
    const window = (await frame.boundingBox())!
    const image = (await body.boundingBox())!
    expect(window.height).toBeCloseTo(Math.min(height * 0.51, 448), 0)
    expect(image.height / window.height).toBeCloseTo(1.9, 1)
    expect(image.y).toBeCloseTo(window.y, 0)
    expect(image.x + image.width / 2).toBeCloseTo(
      window.x + window.width / 2,
      0,
    )
    if (reviewDir && width === 375) {
      await page.screenshot({
        path: resolve(reviewDir, 'character-creation-preview.png'),
      })
    }
  }
  await page.setViewportSize(viewport)
  await advance()
  const heading = page.getByRole('heading', { name: 'Nome e atributos' })
  await expect(heading).toHaveCSS('position', 'absolute')
  await expect(name).toHaveAttribute('placeholder', 'Nome do personagem')
  await expect(page.locator('label[for="character-name"]')).toHaveCount(0)
  if (reviewDir) {
    await page.screenshot({
      path: resolve(reviewDir, 'character-creation-details.png'),
    })
  }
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
  await expect(page).toHaveURL(/game\/entrance$/)
  await expect(page.getByRole('banner')).toContainText(chosen)
  await page
    .getByRole('dialog', { name: 'Nova conquista' })
    .getByRole('button', { name: 'Continuar' })
    .click()
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('button', { name: 'Menu principal' }).click()
  await expect(page).toHaveURL(/character-selection$/)
  await expect(
    page.getByRole('button', { name: `Jogar com ${chosen}` }),
  ).toBeVisible()
  const before = (await (await page.request.get('/api/characters/me')).json())
    .character
  await page.reload()
  await expect(page.getByText(chosen, { exact: true })).toBeVisible()
  if (reviewDir) {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({
      path: resolve(reviewDir, 'character-selection-with-character.png'),
    })
  }

  await openCreation()
  await advance()
  const suffix = username
    .slice(5, 9)
    .replace(/[0-9]/g, (digit) => String.fromCharCode(65 + Number(digit)))
  const wideName = 'W'.repeat(20 - suffix.length) + suffix
  await name.fill(wideName)
  await create()
  const modal = page.getByRole('dialog', { name: 'Substituir personagem?' })
  await expect(modal).toBeVisible()
  await expect(modal.getByRole('button', { name: 'Cancelar' })).toBeFocused()
  await expect(modal).not.toContainText(chosen)
  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()
  await expect(name).toHaveValue(wideName)
  expect(
    (await (await page.request.get('/api/characters/me')).json()).character.id,
  ).toBe(before.id)
  await create()
  await page.mouse.click(4, 4)
  await expect(modal).toBeHidden()
  await create()
  await modal.getByRole('button', { name: 'Substituir' }).click()
  await expect(page).toHaveURL(/game\/entrance$/)
  await expect(page.getByRole('banner')).toContainText(wideName)
  await page
    .getByRole('dialog', { name: 'Nova conquista' })
    .getByRole('button', { name: 'Continuar' })
    .click()
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('button', { name: 'Menu principal' }).click()
  await expect(page).toHaveURL(/character-selection$/)
  expect(
    (await (await page.request.get('/api/characters/me')).json()).character.id,
  ).not.toBe(before.id)
  const newCharacter = page.getByRole('button', { name: 'Novo personagem' })
  await expect(page.getByRole('button', { name: 'Continuar' })).toHaveCount(0)
  await expect(newCharacter).toHaveAttribute('data-variant', 'outline')
  await expect(page.getByRole('button', { name: 'Sair' })).toHaveAttribute(
    'data-variant',
    'outline',
  )
  const summary = page.getByRole('button', { name: `Jogar com ${wideName}` })
  await page.setViewportSize({ width: 320, height: 640 })
  await expect(summary).toHaveCSS('padding-left', '4px')
  expect(
    await summary.evaluate((element) =>
      parseFloat(getComputedStyle(element).borderTopLeftRadius),
    ),
  ).toBeGreaterThan(999)
  expect(
    await summary.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true)
})
