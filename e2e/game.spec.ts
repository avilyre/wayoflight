import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import process from 'node:process'
import { expect, test } from '@playwright/test'

test('guards the game and supports inventory, menu navigation, and logout', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  })
  await page.goto('/game')
  await expect(page).toHaveURL(/\/login$/)
  const authBack = page.getByRole('button', { name: 'Voltar' })
  await expect(authBack).toHaveCSS('width', '40px')
  const chevronPath = await authBack.locator('svg path').getAttribute('d')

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
  await expect(navbar.locator('circle')).toHaveCount(0)
  const portrait = navbar.locator('img[src$="/portrait.webp"]')
  await expect(portrait).toHaveCSS('scale', '1.25')
  await expect(portrait.locator('..')).toHaveCSS('width', '48px')
  await expect(portrait.locator('..')).toHaveCSS('border-top-width', '1px')
  await expect(portrait.locator('..')).toHaveCSS('overflow', 'hidden')
  const health = navbar.getByRole('progressbar', { name: 'Vida' })
  const xp = navbar.getByRole('progressbar', { name: 'Experiência' })
  await expect(health).toHaveText('100/100')
  await expect(xp).toHaveText('50/100')
  await expect(xp.locator('span').first()).toHaveAttribute(
    'style',
    /width: 50%/,
  )
  const divider = navbar.locator('[data-slot="separator"]')
  await expect(divider).toHaveAttribute('data-orientation', 'vertical')
  await expect(divider.locator('xpath=following-sibling::*[1]')).toContainText(
    'Ouro 0',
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
    const buttonSize = width < 375 ? '44px' : '48px'
    const iconSize = width < 375 ? '28px' : '32px'
    for (const action of [inventory, settings]) {
      await expect(action).toHaveCSS('width', buttonSize)
      await expect(action).toHaveCSS('height', buttonSize)
      await expect(action.locator('img')).toHaveCSS('width', iconSize)
      await expect(action.locator('img')).toHaveCSS('height', iconSize)
    }
    const healthBox = (await health.boundingBox())!
    const xpBox = (await xp.boundingBox())!
    expect(healthBox.y).toBe(xpBox.y)
    expect(healthBox.width).toBeCloseTo(xpBox.width, 1)
    expect(healthBox.height).toBe(16)
    expect(xpBox.x - healthBox.x - healthBox.width).toBeCloseTo(4, 1)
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
    if (review && [320, 375, 430, 844, 1440].includes(width))
      await navbar.screenshot({ path: resolve(review, `navbar-${width}.png`) })
    if (review && width === 375) {
      await page.screenshot({ path: resolve(review, 'navbar-mobile.png') })
      await navbar.screenshot({ path: resolve(review, 'navbar-detail.png') })
    }
    await inventory.focus()
    await page.keyboard.press('Enter')
    await expect(sheet).toBeVisible()
    await expect(sheet).toHaveCSS('border-bottom-left-radius', '24px')
    await expect(sheet.getByRole('button', { name: 'Voltar' })).toBeFocused()
    const back = sheet.getByRole('button', { name: 'Voltar' })
    await expect(back).toHaveCSS('width', '40px')
    await expect(back.locator('svg')).toHaveCSS('width', '20px')
    await expect(back.locator('svg path')).toHaveAttribute('d', chevronPath!)
    await expect(back.locator('img')).toHaveCount(0)

    const inventoryHealth = sheet.getByRole('progressbar', { name: 'Vida' })
    const inventoryXp = sheet.getByRole('progressbar', { name: 'Experiência' })
    await expect(inventoryHealth).toHaveText('100/100')
    await expect(inventoryXp).toHaveText('50/100')
    await expect(inventoryXp.locator('span').first()).toHaveAttribute(
      'style',
      /width: 50%/,
    )
    const inventoryHealthBox = (await inventoryHealth.boundingBox())!
    const inventoryXpBox = (await inventoryXp.boundingBox())!
    expect(inventoryHealthBox.height).toBe(16)
    expect(inventoryXpBox.height).toBe(16)
    expect(inventoryXpBox.x).toBeCloseTo(inventoryHealthBox.x, 1)
    expect(inventoryXpBox.width).toBeCloseTo(inventoryHealthBox.width, 1)
    expect(
      inventoryXpBox.y - inventoryHealthBox.y - inventoryHealthBox.height,
    ).toBeCloseTo(4, 1)
    for (const bar of [inventoryHealth, inventoryXp]) {
      const track = (await bar.boundingBox())!
      const value = (await bar.locator('span').last().boundingBox())!
      expect(value.x + value.width / 2).toBeCloseTo(
        track.x + track.width / 2,
        1,
      )
    }
    const inventoryLevel = sheet.getByText('Nv. 1', { exact: true })
    const gold = sheet.getByTitle('Ouro 0')
    const coin = gold.locator('img')
    const amount = gold.getByText('0', { exact: true })
    await expect(coin).toHaveCSS('width', '16px')
    await expect(coin).toHaveAttribute(
      'src',
      (await navbar.getByTitle('Ouro 0').locator('img').getAttribute('src'))!,
    )
    const levelBox = (await inventoryLevel.boundingBox())!
    const coinBox = (await coin.boundingBox())!
    const amountBox = (await amount.boundingBox())!
    expect(levelBox.x).toBeCloseTo(inventoryHealthBox.x, 1)
    expect(levelBox.y + levelBox.height / 2).toBeCloseTo(
      coinBox.y + coinBox.height / 2,
      1,
    )
    expect(coinBox.y + coinBox.height).toBeLessThan(inventoryHealthBox.y)
    expect(amountBox.x - coinBox.x - coinBox.width).toBeCloseTo(2, 1)
    expect(amountBox.x + amountBox.width).toBeCloseTo(
      inventoryHealthBox.x + inventoryHealthBox.width,
      1,
    )
    const items = sheet.getByRole('list', { name: 'Itens', exact: true })
    const equipment = sheet.getByRole('list', { name: 'Equipamentos' })
    await expect(items.getByRole('listitem')).toHaveCount(10)
    await expect(equipment.getByRole('listitem')).toHaveCount(5)
    const coordinates = (element: HTMLElement | SVGElement) =>
      Array.from(element.children, (slot) => {
        const { x, y, width, height } = slot.getBoundingClientRect()
        return { x, y, width, height }
      })
    const itemSlots = await items.evaluate(coordinates)
    const equipmentSlots = await equipment.evaluate(coordinates)
    expect(itemSlots[0]!.width).toBeLessThanOrEqual(64)
    expect(itemSlots[0]!.width).toBeCloseTo(itemSlots[0]!.height, 1)
    expect(
      itemSlots[5]!.y - itemSlots[0]!.y - itemSlots[0]!.height,
    ).toBeCloseTo(8, 1)
    for (let index = 0; index < 5; index++) {
      expect(itemSlots[index]!.x).toBeCloseTo(equipmentSlots[index]!.x)
      expect(itemSlots[index]!.x).toBeCloseTo(itemSlots[index + 5]!.x)
      expect(itemSlots[index]!.y).toBeCloseTo(itemSlots[0]!.y)
      expect(equipmentSlots[index]!.y).toBeCloseTo(equipmentSlots[0]!.y)
      if (index > 0)
        expect(
          itemSlots[index]!.x -
            itemSlots[index - 1]!.x -
            itemSlots[index - 1]!.width,
        ).toBeCloseTo(8, 1)
    }
    await expect(sheet.getByText('Inventário vazio')).toHaveCount(0)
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
    if (width === 844) {
      const lastItem = items.getByRole('listitem').last()
      await lastItem.scrollIntoViewIfNeeded()
      await expect(lastItem).toBeInViewport()
      await expect(back).toBeInViewport()
    }
    if (review && [320, 375, 1440, 844].includes(width)) {
      await sheet
        .getByRole('heading', { name: 'Status' })
        .scrollIntoViewIfNeeded()
      await page.screenshot({
        path: resolve(review, `inventory-${width}.png`),
        animations: 'disabled',
      })
    }
    if (width === 320) await page.mouse.click(4, 4)
    else if (width === 375) await page.keyboard.press('Escape')
    else await sheet.getByRole('button', { name: 'Voltar' }).click()
    await expect(sheet).toBeHidden()
    await expect(inventory).toBeFocused()
  }
  expect(writes).toEqual([])

  await page.setViewportSize({ width: 320, height: 640 })
  for (const hp of [75, 25, 0, 123456789]) {
    await page.route(
      '**/api/characters/me',
      async (route) => {
        const response = await route.fetch()
        const data = await response.json()
        data.character.currentHp = hp
        if (hp > 100) {
          data.character.maxHp = 999999999
          data.character.gold = 987654321
        }
        await route.fulfill({ response, json: data })
      },
      { times: 1 },
    )
    await page.reload()
    await expect(health).toHaveAttribute('aria-valuenow', String(hp))
    await expect(health).toHaveText(`${hp}/${hp > 100 ? 999999999 : 100}`)
    if (hp > 100) {
      const gold = navbar
        .getByTitle('Ouro 987654321')
        .locator('[aria-hidden=true]')
      await expect(gold).toHaveText('987654321')
      expect(
        (await gold.boundingBox())!.x + (await gold.boundingBox())!.width,
      ).toBeLessThanOrEqual((await inventory.boundingBox())!.x)
      await inventory.click()
      await expect(sheet.getByRole('progressbar', { name: 'Vida' })).toHaveText(
        '123456789/999999999',
      )
      await expect(
        sheet
          .getByTitle('Ouro 987.654.321')
          .getByText('987.654.321', { exact: true }),
      ).toBeVisible()
      const goldBox = (await sheet
        .getByTitle('Ouro 987.654.321')
        .boundingBox())!
      const trackBox = (await sheet
        .getByRole('progressbar', { name: 'Vida' })
        .boundingBox())!
      expect(goldBox.x).toBeGreaterThanOrEqual(trackBox.x)
      expect(goldBox.x + goldBox.width).toBeCloseTo(
        trackBox.x + trackBox.width,
        1,
      )
      await sheet.getByRole('button', { name: 'Voltar' }).click()
    }
    const level = navbar.getByText('Nv. 1', { exact: true })
    await expect(level).toBeVisible()
    expect(
      await level.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true)
    await expect(xp).toHaveText('50/100')
    const value = health.locator('span').last()
    expect(
      await value.evaluate((node) => node.scrollWidth <= node.clientWidth),
    ).toBe(true)
    if (review)
      await navbar.screenshot({
        path: resolve(review, `navbar-health-${hp}.png`),
      })
  }

  await page.setViewportSize({ width: 375, height: 812 })
  await settings.click()
  const options = page.getByRole('dialog', { name: 'Configurações' })
  const settingsBack = options.getByRole('button', { name: 'Voltar' })
  await expect(settingsBack).toHaveCSS('width', '40px')
  await expect(settingsBack.locator('svg path')).toHaveAttribute(
    'd',
    chevronPath!,
  )
  await expect(settingsBack.locator('img')).toHaveCount(0)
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
