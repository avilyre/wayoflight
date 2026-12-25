import {
  acknowledgeFixtureAchievements,
  loginFixtureAccount,
} from './account-fixture'
import process from 'node:process'
import { resolve } from 'node:path'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

let cityPlayer: {
  name: string
  cookies: Awaited<ReturnType<BrowserContext['cookies']>>
}

test.beforeAll(async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL })
  try {
    const page = await context.newPage()
    await prepareCityPage(page)
    const name = await createCityPlayer(page)
    cityPlayer = { name, cookies: await context.cookies() }
  } finally {
    await context.close()
  }
})

test('shows Oakhaven and navigates between both protected areas', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await prepareCityPage(page)

  await page.goto('/game/city')
  await expect(page).toHaveURL(/\/login$/)

  await page.context().addCookies(cityPlayer.cookies)

  await Promise.all([
    page.waitForResponse('**/api/characters/me/rewards'),
    page.goto('/game'),
  ])
  await expect(page).toHaveURL(/\/game\/entrance$/)

  const apiRequests: string[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/api/')) apiRequests.push(pathname)
  })

  const main = page.getByRole('main')
  const navbar = page.getByRole('banner', { name: 'Painel do jogador' })
  const enter = main.getByRole('link', { name: /Entrar/ })
  const exit = main.getByRole('link', {
    name: 'Voltar aos arredores',
    exact: true,
  })
  const shortcuts = main.getByRole('region', { name: 'Opções da cidade' })
  const cityArea = main.locator('.city-area')
  const cityScroll = main.locator('.city-scroll')
  const entranceScroll = main.locator('[data-city-entrance-scroll]')
  const divider = cityScroll.locator('[data-slot=separator]')
  const heading = main.getByRole('heading', { name: 'Vila de Oakhaven' })

  for (const [width, height] of [
    [320, 640],
    [375, 812],
    [380, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
    [844, 390],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width: width!, height: height! })
    await expect(heading).toBeVisible()
    const outdoor = main
      .getByRole('region', { name: 'Arredores' })
      .getByRole('button')
    await expect(outdoor).toHaveCount(4)
    for (const [index, name] of [
      'Jardim',
      'Floresta',
      'Mina',
      'Ruínas',
    ].entries()) {
      await expect(outdoor.nth(index)).toHaveAccessibleName(
        new RegExp(`^${name} `),
      )
    }
    const garden = outdoor.first()
    const forest = outdoor.nth(1)
    expect(
      (await garden.boundingBox())?.y === (await forest.boundingBox())?.y,
    ).toBe(width! >= 360)

    await reviewArea('entrance', width!)
    await expectLastCardAboveNavbar('entrance', width!, height!)
    await enter.click()
    await expect(page).toHaveURL(/\/game\/city$/)
    await expect(heading).toBeFocused()
    await expect(exit).toHaveAttribute('href', '/game/entrance')
    await expect(exit).toHaveCSS('height', '44px')
    await expect(main.locator('.city-header').getByRole('link')).toHaveText(
      'Voltar aos arredores',
    )
    await expect(exit.locator('img')).toHaveAttribute(
      'src',
      /arrow-left\.webp$/,
    )
    await expect(main.getByRole('article').getByRole('heading')).toHaveText([
      'Chat',
      'Missões',
    ])
    await expect(
      main.getByRole('button', {
        name: 'Mercado Construa, compre e venda equipamentos.',
      }),
    ).toBeVisible()
    await expect(
      main.getByRole('button', { name: 'Ferreiro Evolua seus equipamentos.' }),
    ).toBeVisible()
    await expect(main.getByRole('link')).toHaveCount(1)
    await expect(shortcuts.getByRole('button')).toHaveCount(5)
    const mail = shortcuts.getByRole('button', { name: 'Correio', exact: true })
    await expect(mail).toHaveAccessibleDescription('Nova notificação')
    const dot = shortcuts.locator('button > span[aria-hidden="true"]')
    await expect(dot).toHaveCount(1)
    await expect(dot).toHaveCSS('background-color', 'rgb(240, 68, 68)')
    await expect(dot).toBeInViewport({ ratio: 1 })
    const marker = (await dot.boundingBox())!
    const box = (await mail.boundingBox())!
    expect(marker.width).toBe(10)
    expect(marker.height).toBe(10)
    expect(marker.y).toBeLessThan(box.y)
    expect(marker.y + marker.height).toBeGreaterThan(box.y)
    expect(marker.x + marker.width / 2).toBeCloseTo(box.x + box.width - 2, 0)
    await reviewArea('interior', width!)
    await expect(
      cityScroll.getByRole('region', { name: 'Opções da cidade' }),
    ).toHaveCount(1)
    const shortcutRow = (await shortcuts.boundingBox())!
    const line = (await divider.boundingBox())!
    const firstCard = (await cityScroll
      .getByRole('article')
      .first()
      .boundingBox())!
    const title = (await heading.boundingBox())!
    expect(line.y - (shortcutRow.y + shortcutRow.height)).toBeCloseTo(12, 0)
    expect(firstCard.y - (line.y + line.height)).toBeCloseTo(12, 0)

    const scroller = height! <= 450 ? cityArea : cityScroll
    const initialScrollTop = await scroller.evaluate((node) => node.scrollTop)
    await expectLastCardAboveNavbar('interior', width!, height!)
    const finalScrollTop = await scroller.evaluate((node) => node.scrollTop)
    const scrollOffset = finalScrollTop - initialScrollTop
    if (height! <= 640) expect(scrollOffset).toBeGreaterThan(0)
    expect((await shortcuts.boundingBox())!.y).toBeCloseTo(
      shortcutRow.y - scrollOffset,
      0,
    )
    expect((await divider.boundingBox())!.y).toBeCloseTo(
      line.y - scrollOffset,
      0,
    )
    if (height! > 450) expect(await heading.boundingBox()).toEqual(title)

    await navbar.getByRole('button', { name: 'Inventário' }).click()
    const inventory = page.getByRole('dialog', { name: 'Inventário' })
    await expect(inventory).toBeVisible()
    await expectBackdrop(inventory)
    await inventory.getByRole('button', { name: 'Voltar' }).click()
    await expect(inventory).toBeHidden()
    await exit.click()
    await expect(page).toHaveURL(/\/game\/entrance$/)
  }

  await page.goBack()
  await expect(page).toHaveURL(/\/game\/city$/)
  await page.goForward()
  await expect(page).toHaveURL(/\/game\/entrance$/)
  await enter.click()
  await expect(page).toHaveURL(/\/game\/city$/)
  expect(apiRequests).toEqual(Array<string>(9).fill('/api/locations'))

  await page.reload()
  await expect(page).toHaveURL(/\/game\/city$/)
  await expect(navbar).toContainText(cityPlayer.name)
  await navbar.getByRole('button', { name: 'Configurações' }).click()
  const settings = page.getByRole('dialog', { name: 'Configurações' })
  await expect(settings).toBeVisible()
  await expectBackdrop(settings)

  await settings.getByRole('button', { name: 'Voltar' }).click()
  await expect(settings).toBeHidden()
  async function expectBackdrop(sheet: typeof navbar) {
    await expect
      .poll(() =>
        sheet.evaluate(
          (node) => getComputedStyle(node, '::backdrop').backgroundColor,
        ),
      )
      .toBe('rgba(12, 8, 5, 0.75)')
  }

  async function reviewArea(area: string, width: number) {
    await expect(main.getByRole('link')).toHaveCount(1)
    await expect(main.getByRole('dialog')).toHaveCount(0)
    const art = main.locator('img[src^="/assets/city/"]')
    await expect(art).toHaveCount(area === 'entrance' ? 5 : 4)
    for (const image of await art.all()) {
      await image.scrollIntoViewIfNeeded()
      await expect
        .poll(() =>
          image.evaluate((node: HTMLImageElement) => node.naturalWidth),
        )
        .toBeGreaterThan(0)
    }
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width)
    const scrollers =
      area === 'entrance' ? [entranceScroll] : [cityArea, cityScroll]
    for (const scroller of scrollers) {
      await scroller.evaluate((node) =>
        node.scrollTo({ top: 0, behavior: 'instant' }),
      )
      await expect
        .poll(() => scroller.evaluate((node) => node.scrollTop))
        .toBe(0)
    }

    const review = process.env.CITY_SCREENSHOTS
    if (review) {
      await page.screenshot({ path: resolve(review, `${area}-${width}.png`) })
    }
  }

  async function expectLastCardAboveNavbar(
    area: string,
    width: number,
    height: number,
  ) {
    const scroller =
      area === 'entrance'
        ? entranceScroll
        : height <= 450
          ? cityArea
          : cityScroll
    const last = (
      area === 'entrance'
        ? main.getByRole('region', { name: 'Arredores' }).getByRole('button')
        : main.getByRole('button', { name: /^Ferreiro / })
    ).last()
    const bar = (await navbar.boundingBox())!
    const viewport = (await scroller.boundingBox())!
    expect(viewport.y + viewport.height).toBeCloseTo(height)
    await expect(navbar).toHaveCSS('position', 'fixed')

    await scroller.evaluate((node) =>
      node.scrollTo({ top: node.scrollHeight, behavior: 'instant' }),
    )
    const card = (await last.boundingBox())!
    expect(bar.y - (card.y + card.height)).toBeGreaterThanOrEqual(24)
    expect(await navbar.boundingBox()).toEqual(bar)

    const review = process.env.CITY_SCREENSHOTS
    if (review) {
      await page.screenshot({
        path: resolve(review, `${area}-${width}-end.png`),
      })
    }
  }
})

test('scrolls the city shortcuts and activates visible options', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await prepareCityPage(page)
  await page.context().addCookies(cityPlayer.cookies)
  await Promise.all([
    page.waitForResponse('**/api/characters/me/rewards'),
    page.goto('/game/city'),
  ])
  await expect(page).toHaveURL(/\/game\/city$/)
  const main = page.getByRole('main')
  const shortcuts = main.getByRole('region', { name: 'Opções da cidade' })
  const exit = main.getByRole('link', { name: 'Voltar aos arredores' })
  const apiRequests: string[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/api/')) apiRequests.push(pathname)
  })

  const shortcutButtons = shortcuts.getByRole('button')
  const more = main.getByRole('button', { name: 'Ver mais opções da cidade' })
  const previous = main.getByRole('button', {
    name: 'Ver opções anteriores da cidade',
  })
  const cityDescription = main.getByText(/Uma pequena vila cercada/)
  await expect(cityDescription).toHaveCount(0)
  await expect(shortcutButtons).toHaveText([
    'Ranking',
    'Eventos',
    'Correio',
    'Conquistas',
    'Armazém',
  ])

  const buttonBounds = await Promise.all(
    (await shortcutButtons.all()).map((button) => button.boundingBox()),
  )
  for (const [index, bounds] of buttonBounds.entries()) {
    const next = buttonBounds[index + 1]
    if (next) expect(next.x - (bounds!.x + bounds!.width)).toBeCloseTo(12, 0)
  }

  for (const button of await shortcutButtons.all()) {
    const bounds = (await button.boundingBox())!
    expect(bounds.width).toBeGreaterThanOrEqual(44)
    expect(bounds.height).toBe(64)
    await expect(button).toHaveCSS('border-radius', '6px')
    await expect(button).toHaveCSS('border-color', 'rgb(101, 71, 45)')
    await expect(button.locator('img')).toHaveCSS('width', '32px')
  }
  await page.setViewportSize({ width: 320, height: 640 })
  await expect(shortcuts).toHaveCSS('scrollbar-width', 'none')
  await expect(previous).toBeHidden()
  await expect(more).toBeVisible()
  const row = (await shortcuts.boundingBox())!
  await page.mouse.click(row.x + row.width - 4, row.y + 10)
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  const scrollLeft = () => shortcuts.evaluate((node) => node.scrollLeft)
  await shortcuts.focus()
  await shortcuts.press('ArrowRight')
  await expect.poll(scrollLeft).toBeGreaterThan(0)
  await expect(previous).toBeVisible()
  await expect(more).toBeVisible()
  await shortcuts.evaluate((node) =>
    node.scrollTo({ left: 0, behavior: 'instant' }),
  )
  await expect.poll(scrollLeft).toBe(0)
  await more.focus()
  await more.press('Enter')
  await expect.poll(scrollLeft).toBeGreaterThan(0)
  await expect(more).toBeHidden()
  await expect(shortcutButtons.last()).toBeFocused()
  await expect(previous).toBeVisible()
  await page.mouse.click(row.x + 4, row.y + 10)
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  const review = process.env.CITY_SCREENSHOTS
  if (review) {
    await page.screenshot({ path: resolve(review, 'shortcuts-320-end.png') })
  }
  await previous.press('Enter')
  await expect.poll(scrollLeft).toBe(0)
  await expect(previous).toBeHidden()
  await expect(shortcutButtons.first()).toBeFocused()
  await expect(more).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(more).toBeVisible()
  await page.setViewportSize({ width: 430, height: 932 })
  await expect(more).toBeHidden()
  await expect(previous).toBeHidden()
  await expect.poll(scrollLeft).toBe(0)
  apiRequests.length = 0
  for (const [index, name] of [
    'Ranking',
    'Eventos',
    'Correio',
    'Conquistas',
    'Armazém',
  ].entries()) {
    const button = shortcutButtons.nth(index)
    await expect(button.locator('img')).toBeVisible()
    expect(
      await button
        .locator('img')
        .evaluate((node: HTMLImageElement) => node.naturalWidth),
    ).toBeGreaterThan(0)
    await button.press('Enter')
    if (name === 'Conquistas') {
      const sheet = page.getByRole('dialog', { name })
      await expect(sheet.getByText('Suas', { exact: true })).toBeVisible()
      await expect(
        sheet.getByRole('button', { name: 'Equipar Pedra Fundamental' }),
      ).toBeVisible()
      await sheet.getByRole('button', { name: 'Voltar' }).click()
      await expect(button).toBeFocused()
      continue
    }
    await expect(
      page.locator('[data-sonner-toast]').getByText(name, { exact: true }),
    ).toBeVisible()
    await expect(page).toHaveURL(/\/game\/city$/)
  }
  expect(apiRequests).toEqual([])
  await exit.click()
  await expect(cityDescription).toBeVisible()
})

test('opens location catalogs and exposes combat actions', async ({ page }) => {
  await prepareCityPage(page)
  await page.context().addCookies(cityPlayer.cookies)
  await page.goto('/game/entrance')

  const navbar = page.getByRole('banner', { name: 'Painel do jogador' })
  await navbar.getByRole('button', { name: 'Inventário' }).click()
  const inventory = page.getByRole('dialog', { name: 'Inventário' })
  const inventoryBounds = await inventory.boundingBox()
  await inventory.getByRole('button', { name: 'Voltar' }).click()

  const requests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/'))
      requests.push(request.method())
  })
  const locations = [
    [
      'Jardim',
      ['Folhas', 'Água', 'Graveto', 'Pedra', 'Linho', 'Flor'],
      ['Slime', 'Lobo', 'Rei Slime'],
    ],
    [
      'Floresta',
      ['Tronco de Madeira', 'Pedra', 'Linho'],
      ['Lobo Selvagem', 'Abelha Selvagem', 'Rei Lobo'],
    ],
    [
      'Mina',
      ['Minério de Ferro', 'Minério de Ouro', 'Pedra'],
      ['Goblin', 'Rei Goblin'],
    ],
    [
      'Ruínas',
      ['Fragmento de Osso', 'Pedra'],
      ['Esqueleto', 'Bandido', 'Rei Esqueleto'],
    ],
  ] as const

  const review = process.env.CITY_SCREENSHOTS
  if (review) {
    await page.screenshot({ path: resolve(review, 'arredores.png') })
  }

  for (const [name, resources, enemies] of locations) {
    const card = page.getByRole('button', { name: new RegExp(`^${name} `) })
    const cardImages = card.locator('img')
    await expect(cardImages).toHaveCount(1)
    const artwork = (await cardImages.getAttribute('src'))!
    await card.click()
    const sheet = page.getByRole('dialog', { name, exact: true })
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('header img')).toHaveAttribute('src', artwork)
    expect(await sheet.boundingBox()).toEqual(inventoryBounds)
    const activeList = sheet.getByRole('tabpanel').getByRole('listitem')
    const names = activeList.locator('[data-slot=list-entry-title]')
    const resourceTab = sheet.getByRole('tab', { name: 'Recursos' })
    await expect(resourceTab).toHaveAttribute('aria-selected', 'true')
    await expect(names).toHaveText([...resources])
    if (review && name === 'Floresta') {
      await page.screenshot({ path: resolve(review, 'floresta-recursos.png') })
    }
    if (name === 'Jardim') {
      const tabList = sheet.getByRole('tablist')
      const fit = await tabList.evaluate((list) => {
        const tabs = Array.from(list.children) as HTMLElement[]
        const style = getComputedStyle(list)
        const innerWidth =
          list.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight)
        const [first, second] = tabs.map(
          (tab) => tab.getBoundingClientRect().width,
        )
        const twoOverflow = list.scrollWidth - list.clientWidth
        tabs[1]!.hidden = true
        const one = tabs[0]!.getBoundingClientRect().width
        const oneOverflow = list.scrollWidth - list.clientWidth
        tabs[1]!.hidden = false
        return {
          innerWidth,
          first,
          second,
          gap: parseFloat(style.columnGap),
          one,
          oneOverflow,
          twoOverflow,
        }
      })
      expect(fit.first).toBeCloseTo(fit.second!)
      expect(fit.first! + fit.second! + fit.gap).toBeCloseTo(fit.innerWidth)
      expect(fit.one).toBeCloseTo(fit.innerWidth)
      expect(fit.oneOverflow).toBe(0)
      expect(fit.twoOverflow).toBe(0)
      if (review) {
        await page.screenshot({ path: resolve(review, 'jardim-recursos.png') })
      }
      for (const count of [3, 4]) {
        await tabList.evaluate((list) => {
          const sample = list.lastElementChild!.cloneNode(true) as HTMLElement
          sample.removeAttribute('id')
          sample.setAttribute('data-test-sample', '')
          sample.textContent = 'Outra aba'
          list.append(sample)
        })
        const tabBounds = await tabList.getByRole('tab').evaluateAll((tabs) =>
          tabs.map((tab) => {
            const { x, width, right } = tab.getBoundingClientRect()
            return { x, width, right }
          }),
        )
        const bounds = (await tabList.boundingBox())!
        const listRight = bounds.x + bounds.width
        expect(tabBounds).toHaveLength(count)
        expect(tabBounds[0]!.width).toBeCloseTo(tabBounds.at(-1)!.width)
        expect(tabBounds[1]!.right).toBeLessThan(listRight)
        expect(tabBounds[2]!.x).toBeLessThan(listRight)
        expect(tabBounds[2]!.right).toBeGreaterThan(listRight)
        if (review && count === 3) {
          await page.screenshot({
            path: resolve(review, 'abas-com-rolagem.png'),
          })
        }
      }
      await tabList.evaluate((list) => {
        list.scrollLeft = list.scrollWidth
      })
      expect(await tabList.evaluate((list) => list.scrollLeft)).toBeGreaterThan(
        0,
      )
      await tabList.evaluate((list) => {
        list
          .querySelectorAll('[data-test-sample]')
          .forEach((sample) => sample.remove())
      })
      const radii = await activeList.first().evaluate((item) => {
        const row = item.firstElementChild!
        return [row, row.firstElementChild!].map((element) =>
          parseFloat(getComputedStyle(element).borderTopLeftRadius),
        )
      })
      expect(radii.every((radius) => radius > 1000)).toBe(true)
    }
    await resourceTab.focus()
    await resourceTab.press('ArrowRight')
    await expect(sheet.getByRole('tab', { name: 'Invasão' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    await expect(names).toHaveText([...enemies])
    const enemyDetails = activeList.locator(
      '[data-slot=list-entry-description]',
    )
    await expect(enemyDetails).toHaveCount(enemies.length)
    await expect(enemyDetails.first()).toHaveText(/.+/)
    await expect(activeList.last()).not.toContainText(/\d+\s*(?:XP|ouro)\b/i)
    await expect(activeList.first().getByRole('button')).toBeEnabled()
    await expect(sheet).toBeVisible()
    if (review && name === 'Jardim') {
      await page.screenshot({ path: resolve(review, 'jardim-invasao.png') })
    }
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(card).toBeFocused()
    await card.press('Enter')
    await expect(resourceTab).toHaveAttribute('aria-selected', 'true')
    await sheet.getByRole('button', { name: 'Voltar' }).click()
    await expect(page).toHaveURL(/\/game\/entrance$/)
  }
  expect(requests).toEqual([])
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`shows tab content with reduced motion set to ${reducedMotion}`, async ({
    page,
  }) => {
    await prepareCityPage(page)
    await page.emulateMedia({ reducedMotion })
    await page.setViewportSize({ width: 375, height: 480 })
    await page.context().addCookies(cityPlayer.cookies)
    await page.addInitScript(() => {
      document.addEventListener('animationstart', (event) => {
        if (
          event.animationName === 'content-enter' &&
          event.target instanceof HTMLElement
        ) {
          event.target.dataset.enterStarted = 'true'
        }
      })
    })
    await page.goto('/game/entrance')
    await page.getByRole('button', { name: /^Jardim / }).click()
    const sheet = page.getByRole('dialog', { name: 'Jardim', exact: true })
    const bar = sheet.getByRole('tablist')
    const resources = bar.getByRole('tab', { name: 'Recursos' })
    const invasion = bar.getByRole('tab', { name: 'Invasão' })
    const panel = sheet.getByRole('tabpanel')
    const content = panel.locator('.content-enter')
    const animates = reducedMotion === 'no-preference'

    async function expectEntrance() {
      await expect(content).toHaveCSS(
        'animation-name',
        animates ? 'content-enter' : 'none',
      )
      if (animates) {
        await expect(content).toHaveCSS('animation-duration', '0.36s')
        await expect(content).toHaveAttribute('data-enter-started', 'true')
      }
    }

    await expectEntrance()
    await expect(resources).toHaveAttribute('aria-selected', 'true')
    await expect(sheet).toHaveCSS(
      'transform',
      animates ? 'matrix(1, 0, 0, 1, 0, 0)' : 'none',
    )
    const scroller = sheet.locator('.overscroll-contain')
    await scroller.evaluate((element) => {
      element.scrollTop = element.scrollHeight
    })
    expect(
      await scroller.evaluate((element) => element.scrollTop),
    ).toBeGreaterThan(0)
    const fixedRegions = [sheet.locator('header'), bar, sheet.locator('footer')]
    const fixedBounds = await Promise.all(
      fixedRegions.map((region) => region.boundingBox()),
    )

    await resources.focus()
    await resources.press('ArrowRight')
    await expect(invasion).toBeFocused()
    expect(await scroller.evaluate((element) => element.scrollTop)).toBe(0)
    await expect(panel).toHaveAccessibleName('Invasão')
    await expectEntrance()

    await invasion.press('ArrowLeft')
    await resources.press('ArrowRight')
    await expect(panel).toHaveCount(1)
    await expect(panel).toHaveAccessibleName('Invasão')
    await expectEntrance()
    expect(
      await Promise.all(fixedRegions.map((region) => region.boundingBox())),
    ).toEqual(fixedBounds)

    await resources.click()
    await expect(panel).toHaveAccessibleName('Recursos')
    await expectEntrance()

    await sheet.getByRole('button', { name: 'Voltar' }).click()
    await page.getByRole('link', { name: /^Entrar / }).click()
    const city = page.locator('.city-area-interior .city-scroll')
    await expect(city).toHaveCSS(
      'animation-name',
      animates ? 'content-enter' : 'none',
    )
  })
}

test('retries a failed location request', async ({ page }) => {
  await prepareCityPage(page)
  await page.context().addCookies(cityPlayer.cookies)
  await page.route(
    '**/api/locations',
    (route) =>
      route.fulfill({
        status: 500,
        json: { error: { code: 'LOC-01' } },
      }),
    { times: 1 },
  )
  await page.goto('/game/entrance')
  await expect(page.getByText('LOC-01')).toBeVisible()
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('button', { name: /^Jardim / })).toBeVisible()
})

async function prepareCityPage(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  })
}

async function createCityPlayer(page: Page, acknowledge = true) {
  const origin = new URL(test.info().project.use.baseURL!).origin
  const headers = { origin }
  const suffix = await loginFixtureAccount(page.request, origin)
  const characterName =
    'Oak' + suffix.replace(/[0-9]/g, (digit) => 'ABCDEFGHIJ'[Number(digit)]!)
  const creation = await page.request.post('/api/characters', {
    headers,
    data: { name: characterName, modelId: 'male-01', replaceCharacterId: null },
  })
  expect(creation.status()).toBe(201)
  if (acknowledge) await acknowledgeFixtureAchievements(page.request, origin)
  return characterName
}

test('collects manual resources, shows one result per batch and preserves gains on reload', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await prepareCityPage(page)
  await page.context().addCookies(cityPlayer.cookies)
  await page.goto('/game/entrance')
  const outdoors = page.getByRole('region', { name: 'Arredores' })
  for (const [place, material] of [
    ['Floresta', 'Tronco de Madeira'],
    ['Mina', 'Minério de Ferro'],
    ['Ruínas', 'Fragmento de Osso'],
  ]) {
    await outdoors
      .getByRole('button', { name: new RegExp('^' + place) })
      .click()
    const location = page.getByRole('dialog', { name: place })
    await location
      .getByRole('button', { name: new RegExp('^' + material) })
      .click()
    await expect(page.getByRole('dialog', { name: material })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
  }

  await outdoors.getByRole('button', { name: /^Jardim/ }).click()
  const garden = page.getByRole('dialog', { name: 'Jardim' })
  await garden.getByRole('button', { name: /^Folhas/ }).click()
  const modal = page.getByRole('dialog', { name: 'Folhas' })
  const review = process.env.CITY_SCREENSHOTS
  if (review) {
    await page.screenshot({ path: resolve(review, 'gathering-mobile.png') })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.screenshot({ path: resolve(review, 'gathering-desktop.png') })
    await page.setViewportSize({ width: 375, height: 812 })
  }
  await page.route('**/gathering/start', (route) =>
    route.fulfill({ status: 409, json: { error: { code: 'INV-08' } } }),
  )
  await modal.getByRole('button', { name: 'Coletar' }).click()
  await expect(
    page.getByText('A mochila está cheia.', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('INV-08', { exact: true })).toBeVisible()
  await page.unroute('**/gathering/start')
  await expect(modal.getByRole('button', { name: 'Coletar' })).toBeEnabled()
  const slider = modal.getByRole('slider')
  for (let step = 0; step < 4; step++) await slider.press('ArrowRight')
  await modal.getByRole('button', { name: 'Coletar' }).click()
  const result = page.getByRole('dialog', { name: 'Itens obtidos' })
  await expect(modal.getByLabel('Unidades coletadas')).toHaveText('1')
  await expect(result).toHaveCount(0)
  await expect(result.getByText('Folhas ×5')).toBeVisible({ timeout: 30_000 })
  await expect(modal).toBeHidden()
  if (review) {
    await page.screenshot({
      path: resolve(review, 'gathering-result-mobile.png'),
    })
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.screenshot({
      path: resolve(review, 'gathering-result-desktop.png'),
    })
    await page.setViewportSize({ width: 375, height: 812 })
  }
  await page.keyboard.press('Escape')
  const resource = garden.getByRole('button', { name: /^Folhas/ })
  await expect(resource).toBeFocused()

  await resource.click()
  await slider.press('ArrowRight')
  await modal.getByRole('button', { name: 'Coletar' }).click()
  await expect(modal.getByLabel('Unidades coletadas')).toHaveText('1')
  await modal.getByRole('button', { name: 'Parar' }).click()
  const partial = page.getByRole('dialog', { name: 'Item obtido', exact: true })
  await expect(partial.getByText('Folhas ×1')).toBeVisible()
  await partial.getByText('Folhas ×1').click()
  await expect(modal.getByRole('button', { name: 'Coletar' })).toBeEnabled()
  await modal.getByRole('slider').press('ArrowLeft')
  await modal.getByRole('button', { name: 'Coletar' }).click()
  await expect(partial.getByText('Folhas ×1')).toBeVisible()
  await expect(modal).toBeHidden()
  await page.reload()
  await expect(partial).toHaveCount(0)
  const response = await page.request.get('/api/characters/me')
  const { character } = await response.json()
  expect(character.experience).toBe(0)
  expect(character.inventory).toEqual([
    expect.objectContaining({ itemId: 'mat_leaves', quantity: 7 }),
  ])
})

test('recovers a committed gathering unit after losing confirmation responses', async ({
  page,
}) => {
  await prepareCityPage(page)
  await page.context().addCookies(cityPlayer.cookies)
  await page.goto('/game/entrance')
  await page.getByRole('button', { name: /^Jardim / }).click()
  const garden = page.getByRole('dialog', { name: 'Jardim' })
  await garden.getByRole('button', { name: /^Folhas/ }).click()
  const modal = page.getByRole('dialog', { name: 'Folhas', exact: true })
  await modal.getByRole('slider').press('ArrowRight')
  let confirmations = 0
  await page.route('**/gathering/collect', async (route) => {
    const response = await route.fetch()
    expect(response.ok()).toBe(true)
    confirmations++
    await route.abort()
  })
  await modal.getByRole('button', { name: 'Coletar' }).click()
  const feedback = page.getByRole('dialog', {
    name: 'Item obtido',
    exact: true,
  })
  await expect(feedback.getByText('Folhas ×1')).toBeVisible()
  expect(confirmations).toBe(2)
  await expect(page.getByText('GAT-09', { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(modal.getByRole('button', { name: 'Coletar' })).toBeEnabled()
})

test('equips the inaugural achievement and manages it in the inventory and city', async ({
  page,
}) => {
  await prepareCityPage(page)
  await createCityPlayer(page, false)
  await page.goto('/game/entrance')
  const notice = page.getByRole('dialog', { name: 'Nova conquista' })
  await expect(notice.getByText('Atualização')).toBeVisible()
  await notice
    .getByRole('button', { name: 'Equipar Pedra Fundamental' })
    .click()
  await expect(notice).toBeHidden()

  const navbar = page.getByRole('banner', { name: 'Painel do jogador' })
  const inventory = page.getByRole('dialog', { name: 'Inventário' })
  const list = page.getByRole('dialog', { name: 'Conquistas' })
  await navbar.getByRole('button', { name: 'Inventário' }).click()
  const attributes = inventory.getByRole('button', { name: 'Atributos' })
  const achievements = inventory.getByRole('button', { name: 'Conquistas' })
  const artwork = inventory.getByRole('img', { name: /de corpo inteiro$/ })
  await expect(artwork).toBeVisible()
  const artworkTop = (await artwork.boundingBox())!.y
  const expectStableArtwork = async () =>
    expect((await artwork.boundingBox())!.y).toBeCloseTo(artworkTop, 1)
  const screenshotDir = process.env.INVENTORY_DISCLOSURE_SCREENSHOTS
  await expect(attributes).toHaveAttribute('aria-expanded', 'false')
  await expect(achievements).toHaveAttribute('aria-expanded', 'false')
  await expect(
    inventory.getByRole('button', { name: /^Espaço [1-3]: equipar conquista/ }),
  ).toHaveCount(0)
  if (screenshotDir) {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({
      path: resolve(screenshotDir, 'inventario-padrao.png'),
    })
  }
  await achievements.press('Space')
  await expect(achievements).toHaveAttribute('aria-expanded', 'true')
  await expectStableArtwork()
  await achievements.press('Space')
  await attributes.press('Enter')
  await expect(attributes).toHaveAttribute('aria-expanded', 'true')
  await expect(achievements).toHaveAttribute('aria-expanded', 'false')
  await expectStableArtwork()
  await attributes.press('Enter')
  await expect(attributes).toHaveAttribute('aria-expanded', 'false')
  await achievements.press('Space')
  await expect(achievements).toHaveAttribute('aria-expanded', 'true')
  await expectStableArtwork()
  if (screenshotDir)
    await page.screenshot({
      path: resolve(screenshotDir, 'inventario-conquistas-abertas.png'),
    })
  const equipped = inventory.getByRole('button', {
    name: 'Espaço 1: Pedra Fundamental',
  })
  await expect(equipped.locator('img')).toHaveAttribute(
    'src',
    /achievement_foundation_stones\.webp$/,
  )
  const detail = page.getByRole('dialog', {
    name: 'Pedra Fundamental',
    exact: true,
  })
  const screenshots = process.env.ACHIEVEMENT_DETAIL_SCREENSHOTS
  const inventoryBounds = await inventory.boundingBox()
  await equipped.click()
  await expect(detail.getByText('Conquista', { exact: true })).toBeVisible()
  await expect(detail.getByText(/Você esteve presente/)).toBeVisible()
  await expect(detail.locator('header img')).toHaveAttribute(
    'src',
    /achievement_foundation_stones\.webp$/,
  )
  expect((await detail.boundingBox())!.height).toBeLessThan(
    inventoryBounds!.height,
  )
  if (screenshots)
    await page.screenshot({
      path: resolve(screenshots, 'conquista-equipada.png'),
    })
  await detail.getByRole('button', { name: 'Voltar' }).click()
  await expect(equipped).toBeFocused()
  await equipped.click()
  const remove = detail.getByRole('button', { name: 'Remover', exact: true })
  await expect(remove).toHaveAttribute('data-variant', 'outline')
  await remove.click()
  await expect(detail).toBeHidden()
  const emptyFirst = inventory.getByRole('button', {
    name: 'Espaço 1: equipar conquista',
  })
  await expect(emptyFirst).toBeFocused()
  for (const width of [320, 375, 390, 430, 1440]) {
    await page.setViewportSize({ width, height: 812 })
    const slots = inventory.getByRole('button', {
      name: /Espaço [1-3]: equipar conquista/,
    })
    const boxes = await Promise.all(
      (await slots.all()).map((slot) => slot.boundingBox()),
    )
    expect(boxes).toHaveLength(3)
    for (const box of boxes) {
      expect(box!.y).toBe(boxes[0]!.y)
      expect(box!.width).toBeCloseTo(box!.height, 0)
    }
  }

  await inventory
    .getByRole('button', { name: 'Espaço 2: equipar conquista' })
    .click()
  expect(await list.boundingBox()).toEqual(await inventory.boundingBox())
  await page.setViewportSize({ width: 375, height: 812 })
  const row = list.getByRole('button', {
    name: 'Pedra Fundamental',
    exact: true,
  })
  await row.press('Enter')
  await expect(detail.getByText(/Você esteve presente/)).toBeVisible()
  if (screenshots)
    await page.screenshot({
      path: resolve(screenshots, 'conquista-desequipada.png'),
    })
  await detail.getByRole('button', { name: 'Voltar' }).click()
  await expect(row).toBeFocused()
  await row.click()
  await detail.getByRole('button', { name: 'Equipar', exact: true }).click()
  await expect(detail).toBeHidden()
  await expect(list).toBeHidden()
  await expect(
    inventory.getByRole('button', { name: 'Espaço 2: Pedra Fundamental' }),
  ).toBeFocused()
  await inventory.getByRole('button', { name: 'Voltar' }).click()

  await page.goto('/game/city')
  await expect(notice).toBeHidden()
  await page.getByRole('button', { name: 'Conquistas', exact: true }).click()
  await list.getByRole('button', { name: 'Remover Pedra Fundamental' }).click()
  await expect(
    list.getByRole('button', { name: 'Equipar Pedra Fundamental' }),
  ).toBeVisible()
})

test('chooses which achievement to replace when all three spaces are occupied', async ({
  page,
}) => {
  await prepareCityPage(page)
  await createCityPlayer(page)
  await page.route('**/api/characters/me/achievements', async (route) => {
    const response = await route.fetch()
    const state = await response.json()
    const [foundation] = state.achievements
    await route.fulfill({
      response,
      json: {
        ...state,
        achievements: [
          foundation,
          ...['Jardineiro', 'Ferreiro', 'Explorador'].map((name, index) => ({
            ...foundation,
            id: 'fixture_' + index,
            name,
            equippedSlot: index + 1,
          })),
        ],
      },
    })
  })
  await page.goto('/game/city')
  const trigger = page.getByRole('button', { name: 'Conquistas', exact: true })
  const sheet = page.getByRole('dialog', { name: 'Conquistas' })
  const equip = sheet.getByRole('button', { name: 'Equipar Pedra Fundamental' })
  const replacement = page.getByRole('dialog', { name: 'Substituir conquista' })
  await trigger.click()
  await equip.click()
  await expect(
    replacement.getByRole('button', { name: /^Substituir / }),
  ).toHaveCount(3)
  await replacement.getByRole('button', { name: 'Cancelar' }).click()
  await expect(equip).toBeFocused()

  await sheet
    .getByRole('button', { name: 'Pedra Fundamental', exact: true })
    .click()
  const detail = page.getByRole('dialog', {
    name: 'Pedra Fundamental',
    exact: true,
  })
  const detailAction = detail.getByRole('button', {
    name: 'Equipar',
    exact: true,
  })
  await detailAction.click()
  await replacement.getByRole('button', { name: 'Cancelar' }).click()
  await expect(detailAction).toBeFocused()
  await detailAction.click()
  const [request] = await Promise.all([
    page.waitForRequest('**/api/characters/me/achievements/equip'),
    replacement.getByRole('button', { name: 'Substituir Ferreiro' }).click(),
  ])
  expect(request.postDataJSON()).toMatchObject({
    achievementId: 'foundation_stone',
    slot: 2,
  })
  await expect(replacement).toBeHidden()
  await expect(
    sheet.getByRole('button', { name: 'Remover Pedra Fundamental' }),
  ).toBeVisible()
})
