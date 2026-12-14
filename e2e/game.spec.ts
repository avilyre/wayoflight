import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import process from 'node:process'
import { expect, test } from '@playwright/test'

test('guards the game and supports inventory, menu navigation, and logout', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  })
  await page.goto('/game')
  await expect(page).toHaveURL(/\/login$/)

  const suffix = randomBytes(6).toString('hex')
  const origin = new URL(test.info().project.use.baseURL!).origin
  const credentials = { username: `player_${suffix}`, password: 'travel123' }
  expect(
    (
      await page.request.post('/api/auth/register', {
        headers: { origin },
        data: { ...credentials, passwordConfirmation: credentials.password },
      })
    ).status(),
  ).toBe(201)
  expect(
    (
      await page.request.post('/api/auth/login', {
        headers: { origin },
        data: credentials,
      })
    ).status(),
  ).toBe(200)

  await page.goto('/game')
  await expect(page).toHaveURL(/\/character-selection$/)
  const characterName =
    'Fenwin' + suffix.replace(/[0-9]/g, (digit) => 'ABCDEFGHIJ'[Number(digit)]!)
  expect(
    (
      await page.request.post('/api/characters', {
        headers: { origin },
        data: {
          name: characterName,
          modelId: 'male-01',
          replaceCharacterId: null,
        },
      })
    ).status(),
  ).toBe(201)
  await page.reload()
  await page.getByRole('button', { name: `Jogar com ${characterName}` }).click()
  await expect(page).toHaveURL(/\/game$/)
  await page.route(
    '**/api/characters/me',
    (route) =>
      route.fulfill({ status: 500, json: { error: { code: 'CHAR-05' } } }),
    { times: 1 },
  )
  await page.reload()
  await expect(page.getByText('CHAR-05', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Tentar novamente' }).click()

  const navbar = page.getByRole('banner', { name: 'Painel do jogador' })
  const inventory = navbar.getByRole('button', { name: 'Inventário' })
  const settings = navbar.getByRole('button', { name: 'Configurações' })
  await expect(navbar).toContainText(characterName)
  await expect(navbar).toHaveCSS('position', 'fixed')
  await expect(navbar.locator('circle').first()).toHaveCSS(
    'stroke-width',
    '4px',
  )

  const writes: string[] = []
  page.on('request', (request) => {
    if (
      new URL(request.url()).pathname.startsWith('/api/') &&
      request.method() !== 'GET'
    )
      writes.push(request.method())
  })
  const review = process.env.GAME_SCREENSHOTS
  const sheet = page.getByRole('dialog', { name: 'Inventário' })
  for (const [width, height] of [
    [320, 640],
    [375, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1440, 900],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(inventory).toHaveCSS('width', '48px')
    await expect(inventory).toHaveCSS('height', '48px')
    await expect(settings).toHaveCSS('width', '48px')
    expect(
      await inventory.evaluate((element) =>
        parseFloat(getComputedStyle(element).borderTopLeftRadius),
      ),
    ).toBeGreaterThan(24)
    const bar = (await navbar.boundingBox())!
    expect(bar.x).toBeGreaterThanOrEqual(12)
    expect(bar.width).toBeLessThanOrEqual(512)
    expect(height - bar.y - bar.height).toBeCloseTo(12)
    expect(
      await navbar.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true)
    for (const image of await navbar.locator('img').all()) {
      await expect
        .poll(() =>
          image.evaluate((element: HTMLImageElement) => element.naturalWidth),
        )
        .toBeGreaterThan(0)
    }
    if (review && width === 375)
      await page.screenshot({ path: resolve(review, 'navbar-mobile.png') })
    await inventory.focus()
    await page.keyboard.press('Enter')
    await expect(sheet).toBeVisible()
    await expect(sheet).toHaveCSS('border-bottom-left-radius', '24px')
    await expect(sheet.getByRole('button', { name: 'Voltar' })).toBeFocused()
    await expect(sheet.getByText('Inventário vazio')).toHaveCount(1)
    await expect(
      sheet.getByRole('img', { name: /corpo inteiro/ }),
    ).toBeVisible()
    await expect
      .poll(() =>
        sheet
          .getByRole('img', { name: /corpo inteiro/ })
          .evaluate((image: HTMLImageElement) => image.naturalWidth),
      )
      .toBeGreaterThan(0)
    if (review && [375, 1440, 844].includes(width))
      await page.screenshot({
        path: resolve(review, `inventory-${width}.png`),
        animations: 'disabled',
      })
    if (width === 844) {
      await sheet.getByText('Inventário vazio').scrollIntoViewIfNeeded()
      await expect(sheet.getByText('Inventário vazio')).toBeInViewport()
      await expect(
        sheet.getByRole('button', { name: 'Voltar' }),
      ).toBeInViewport()
    }
    if (width === 320) await page.mouse.click(4, 4)
    else if (width === 375) await page.keyboard.press('Escape')
    else await sheet.getByRole('button', { name: 'Voltar' }).click()
    await expect(sheet).toBeHidden()
    await expect(inventory).toBeFocused()
  }
  expect(writes).toEqual([])

  await page.setViewportSize({ width: 375, height: 812 })
  await settings.click()
  const options = page.getByRole('dialog', { name: 'Configurações' })
  if (review)
    await page.screenshot({
      path: resolve(review, 'settings-mobile.png'),
      animations: 'disabled',
    })
  await options.getByRole('button', { name: 'Menu principal' }).click()
  await expect(page).toHaveURL(/\/character-selection$/)
  await page.getByRole('button', { name: `Jogar com ${characterName}` }).click()
  await settings.click()

  let release!: () => void
  const pending = new Promise<void>((resolvePending) => {
    release = resolvePending
  })
  await page.route(
    '**/api/auth/logout',
    async (route) => {
      await pending
      await route.fulfill({ status: 500, json: { error: { code: 'AUTH-07' } } })
    },
    { times: 1 },
  )
  await options.getByRole('button', { name: 'Sair' }).click()
  try {
    await expect(options.getByRole('button', { name: 'Saindo' })).toBeDisabled()
    await expect(
      options.getByRole('button', { name: 'Menu principal' }),
    ).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(options).toBeVisible()
    expect(writes).toEqual(['POST'])
  } finally {
    release()
  }
  await expect(options.getByRole('alert')).toContainText('AUTH-07')
  await options.getByRole('button', { name: 'Sair' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto('/game')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Sessão expirada. Entre novamente.')).toHaveCount(
    0,
  )
})
