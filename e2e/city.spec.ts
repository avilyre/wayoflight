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
  const entranceScroll = main.locator('[data-city-entrance-scroll]')
  const interiorScroll = main.locator('[data-city-interior-scroll]')
  const divider = interiorScroll.locator('[data-slot=separator]')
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
    await page.route(
      '**/api/characters/me/city-status',
      (route) => route.fulfill({ json: { mail: { hasUnread: true } } }),
      { times: 1 },
    )
    await enter.click()
    await expect(page).toHaveURL(/\/game\/city$/)
    await expect(heading).toBeFocused()
    await expect(exit).toHaveAttribute('href', '/game/entrance')
    await expect(exit).toHaveCSS('height', '44px')
    await expect(main.locator('header').getByRole('link')).toHaveText(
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
        name: 'Mercado Compre e venda itens com outros aventureiros.',
      }),
    ).toBeVisible()
    await expect(
      main.getByRole('button', { name: 'Ferreiro Evolua seus equipamentos.' }),
    ).toBeVisible()
    await expect(main.getByRole('link')).toHaveCount(1)
    await expect(shortcuts.getByRole('button')).toHaveCount(6)
    const mail = shortcuts.getByRole('button', { name: 'Correio', exact: true })
    await expect(mail).toHaveAccessibleDescription('Nova notificação')
    await shortcuts.evaluate((node) =>
      node.scrollTo({ left: node.scrollWidth, behavior: 'instant' }),
    )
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
    await shortcuts.evaluate((node) =>
      node.scrollTo({ left: 0, behavior: 'instant' }),
    )
    await reviewArea('interior', width!)
    await expect(
      interiorScroll.getByRole('region', { name: 'Opções da cidade' }),
    ).toHaveCount(1)
    const shortcutRow = (await shortcuts.boundingBox())!
    const line = (await divider.boundingBox())!
    const firstCard = (await interiorScroll
      .getByRole('article')
      .first()
      .boundingBox())!
    expect(line.y - (shortcutRow.y + shortcutRow.height)).toBeCloseTo(12, 0)
    expect(firstCard.y - (line.y + line.height)).toBeCloseTo(12, 0)

    const initialScrollTop = await interiorScroll.evaluate(
      (node) => node.scrollTop,
    )
    await expectLastCardAboveNavbar('interior', width!, height!)
    const finalScrollTop = await interiorScroll.evaluate(
      (node) => node.scrollTop,
    )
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
  expect(apiRequests.filter((path) => path === '/api/locations')).toHaveLength(
    9,
  )
  expect(apiRequests).toContain('/api/characters/me/exploration')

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
    await expect(art).toHaveCount(5)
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
    const scrollers = area === 'entrance' ? [entranceScroll] : [interiorScroll]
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
    const scroller = area === 'entrance' ? entranceScroll : interiorScroll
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
    'Construção',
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
    if (next) expect(next.x - (bounds!.x + bounds!.width)).toBeCloseTo(8, 0)
  }

  for (const button of await shortcutButtons.all()) {
    const bounds = (await button.boundingBox())!
    expect(bounds.width).toBeGreaterThanOrEqual(44)
    expect(bounds.height).toBe(68)
    await expect(button).toHaveCSS('border-radius', '12px')
    await expect(button).toHaveCSS('border-color', 'rgba(190, 142, 84, 0.72)')
    await expect(button.locator('img')).toHaveCSS('width', '30px')
  }
  await page.setViewportSize({ width: 320, height: 640 })
  await expect(shortcuts).toHaveCSS('scrollbar-width', 'none')
  await expect(previous).toBeHidden()
  await expect(more).toBeVisible()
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
  for (let step = 0; step < 3 && (await more.isVisible()); step++) {
    const before = await scrollLeft()
    await more.press('Enter')
    await expect.poll(scrollLeft).toBeGreaterThan(before)
  }
  await expect(more).toBeHidden()
  await expect(shortcutButtons.last()).toBeFocused()
  await expect(previous).toBeVisible()
  const review = process.env.CITY_SCREENSHOTS
  if (review) {
    await page.screenshot({ path: resolve(review, 'shortcuts-320-end.png') })
  }
  for (let step = 0; step < 3 && (await previous.isVisible()); step++) {
    const before = await scrollLeft()
    await previous.press('Enter')
    await expect.poll(scrollLeft).toBeLessThan(before)
  }
  await expect.poll(scrollLeft).toBe(0)
  await expect(previous).toBeHidden()
  await expect(shortcutButtons.first()).toBeFocused()
  await expect(more).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(more).toBeVisible()
  await page.setViewportSize({ width: 480, height: 932 })
  await expect(more).toBeHidden()
  await expect(previous).toBeHidden()
  await expect.poll(scrollLeft).toBe(0)
  apiRequests.length = 0
  for (const [index, name] of [
    'Construção',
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
    if (name === 'Construção') {
      const sheet = page.getByRole('dialog', { name })
      await expect(sheet).toBeVisible()
      await sheet.getByRole('button', { name: 'Voltar' }).click()
      await expect(button).toBeFocused()
      continue
    }
    if (name === 'Correio') {
      const sheet = page.getByRole('dialog', { name })
      await expect(sheet).toBeVisible()
      await expect(sheet.getByText('Nenhuma mensagem não lida.')).toBeVisible()
      await sheet.getByRole('button', { name: 'Voltar' }).click()
      await expect(button).toBeFocused()
      continue
    }
    if (name === 'Conquistas') {
      const sheet = page.getByRole('dialog', { name })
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
  expect(
    apiRequests.filter(
      (path) =>
        path !== '/api/characters/me/crafting' &&
        path !== '/api/characters/me/mail',
    ),
  ).toEqual([])
  await exit.click()
  await expect(cityDescription).toBeVisible()
})

test('explores every outdoor scene and restores position after refresh', async ({
  page,
}, info) => {
  test.setTimeout(60_000)
  await prepareCityPage(page)
  await createCityPlayer(page)
  await page.goto('/game/entrance')
  const routes = [
    [
      'Jardim',
      ['Campo Florido', 'Margem do Lago', 'Jardim Profundo'],
      [3, 3, 3],
    ],
    [
      'Floresta',
      ['Entrada da Floresta', 'Clareira', 'Bosque Profundo'],
      [3, 4, 3],
    ],
    ['Mina', ['Entrada da Mina', 'Profundezas'], [2, 3]],
    [
      'Ruínas',
      ['Pátio Abandonado', 'Galeria em Ruínas', 'Câmara Antiga'],
      [2, 2, 2],
    ],
  ] as const
  for (const [name, areas, counts] of routes) {
    await page
      .getByRole('button', { name: new RegExp('^' + name + ' ') })
      .click()
    const scene = page.getByRole('region', { name, exact: true })
    for (const [index, area] of areas.entries()) {
      if (index)
        await scene
          .getByRole('button', { name: 'Avançar para ' + area })
          .click()
      await expect(scene.getByText(area, { exact: true })).toBeVisible()
      const hint = scene.getByText('Toque na lupa para buscar recursos.')
      await expect(hint).toBeVisible()
      const search = scene.getByRole('button', { name: 'Buscar recursos' })
      const rows = scene.getByRole('tabpanel').getByRole('button')
      await expect(rows).toHaveCount(0)
      await expect(search).toBeVisible()
      const art = scene.locator('img').first()
      await expect
        .poll(() =>
          art.evaluate((image: HTMLImageElement) => image.naturalWidth),
        )
        .toBe(1024)
      await page.screenshot({ path: info.outputPath(area + '.png') })
      if (area === 'Entrada da Floresta') {
        for (const width of [320, 375, 390, 430, 1440]) {
          await page.setViewportSize({ width, height: 812 })
          const boxes = await Promise.all(
            (await scene.locator('.scene-stage button').all()).map((point) =>
              point.boundingBox(),
            ),
          )
          const up = await scene
            .getByRole('button', { name: 'Avançar para Clareira' })
            .boundingBox()
          const down = await scene
            .getByRole('button', { name: 'Voltar aos arredores' })
            .boundingBox()
          const lens = await search.boundingBox()
          expect(lens!.y + lens!.height / 2).toBeCloseTo(
            (up!.y + up!.height + down!.y) / 2,
            0,
          )
          for (const box of [up, down, lens]) {
            expect(box!.x + box!.width / 2).toBeCloseTo(width / 2, 0)
          }
          for (const box of boxes) {
            expect(box!.width).toBeGreaterThanOrEqual(44)
            expect(box!.height).toBeGreaterThanOrEqual(44)
            expect(box!.x).toBeGreaterThanOrEqual(0)
            expect(box!.x + box!.width).toBeLessThanOrEqual(width)
          }
        }
        await page.setViewportSize({ width: 375, height: 812 })
      }
      await search.click()
      await expect(hint).toBeHidden()
      await expect(rows).toHaveCount(counts[index]!)
      if (area === 'Entrada da Floresta') {
        await expect(scene.getByRole('listitem').first()).toHaveCSS(
          'animation-name',
          'none',
        )
        await expect(rows.last()).toBeInViewport({ ratio: 1 })
        const lastRow = await rows.last().boundingBox()
        const hud = await page
          .getByRole('banner', { name: 'Painel do jogador' })
          .boundingBox()
        expect(lastRow!.y + lastRow!.height).toBeLessThanOrEqual(hud!.y)
        await page.screenshot({ path: info.outputPath('resource.png') })
        await search.click()
        await expect(rows).toHaveCount(counts[index]!)
      }
      await scene.getByRole('tab', { name: 'Caçada' }).click()
      await expect(hint).toBeHidden()
      await expect(search).toBeHidden()
      await expect(
        scene.getByRole('tabpanel').getByRole('listitem').first(),
      ).toBeVisible()
      await expect(
        scene.getByRole('button', { name: 'Buscar inimigo' }),
      ).toBeVisible()
      if (area === 'Entrada da Floresta')
        await page.screenshot({
          path: info.outputPath('hunting.png'),
          animations: 'disabled',
        })
      await scene.getByRole('tab', { name: 'Recursos' }).click()
      await expect(rows).toHaveCount(counts[index]!)
    }
    await page.reload()
    await expect(scene.getByText(areas.at(-1)!, { exact: true })).toBeVisible()
    for (let index = areas.length - 1; index >= 0; index--) {
      await scene
        .getByRole('button', {
          name: index
            ? 'Retornar para ' + areas[index - 1]
            : 'Voltar aos arredores',
        })
        .click()
      if (index)
        await expect(
          scene.getByText(areas[index - 1]!, { exact: true }),
        ).toBeVisible()
    }
    await expect(page.getByRole('region', { name: 'Arredores' })).toBeVisible()
  }
})

test('reveals resources progressively even without artwork and travels while hunting', async ({
  page,
}) => {
  await prepareCityPage(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await createCityPlayer(page)
  await page.route('**/forest_entrance.webp', (route) => route.abort(), {
    times: 1,
  })
  await page.goto('/game/entrance')
  await page.getByRole('button', { name: /^Floresta / }).click()
  const forest = page.getByRole('region', { name: 'Floresta', exact: true })
  const retry = forest.getByRole('button', { name: 'Recarregar cenário' })
  await expect(retry).toBeVisible()
  const rows = forest.getByRole('tabpanel').getByRole('button')
  const now = Date.now()
  await page.clock.install({ time: now })
  await page.clock.pauseAt(now + 10000)
  const search = forest.getByRole('button', { name: 'Buscar recursos' })
  await search.click()
  await expect(search).toBeDisabled()
  await expect(search).toHaveCSS('animation-name', 'pulse')
  const loading = forest.getByRole('status', { name: 'Procurando recursos' })
  await expect(loading).toBeVisible()
  await expect(loading.locator('.activity-dot')).toHaveCount(3)
  const hint = forest.getByText('Toque para coletar', { exact: true })
  await expect(hint).toBeHidden()
  await page.clock.runFor(999)
  await expect(rows).toHaveCount(0)
  await page.clock.runFor(1)
  await expect(rows).toHaveCount(1)
  await expect(loading).toBeHidden()
  await expect(hint).toBeVisible()
  const items = forest.getByRole('listitem')
  await expect(items.first()).toHaveCSS('animation-name', 'scene-fade-in')
  await page.clock.runFor(1000)
  await expect(rows).toHaveCount(2)
  await expect(items.last()).toHaveCSS('animation-name', 'scene-fade-in')
  await expect(search).toBeDisabled()
  await page.clock.runFor(1000)
  await expect(rows).toHaveCount(3)
  await expect(search).toBeEnabled()
  await expect(search).toHaveCSS('animation-name', 'none')
  await page.clock.resume()
  await retry.click()
  await expect(retry).toBeHidden()
  await forest.getByRole('tab', { name: 'Caçada' }).click()
  await expect(
    forest.getByText('Toque na lupa para procurar', { exact: true }),
  ).toBeVisible()
  await forest.getByRole('button', { name: 'Avançar para Clareira' }).click()
  await expect(
    forest.getByRole('button', { name: 'Buscar inimigo' }),
  ).toBeVisible()
  const headerBack = forest.getByRole('button', { name: 'Voltar', exact: true })
  await headerBack.click()
  await expect(
    forest.getByText('Entrada da Floresta', { exact: true }),
  ).toBeVisible()
  await forest.getByRole('tab', { name: 'Recursos' }).click()
  await expect(rows).toHaveCount(0)
  await search.click()
  await expect(search).toBeDisabled()
  await headerBack.click()
  await expect(page.getByRole('region', { name: 'Arredores' })).toBeVisible()
})

test('scrolls only the outdoor lists on a short phone', async ({ page }) => {
  await prepareCityPage(page)
  await page.setViewportSize({ width: 320, height: 568 })
  await createCityPlayer(page)
  await page.goto('/game/entrance')
  await page.getByRole('button', { name: /^Floresta / }).click()
  await page.getByRole('button', { name: 'Avançar para Clareira' }).click()
  const forest = page.getByRole('region', { name: 'Floresta', exact: true })
  const search = forest.getByRole('button', { name: 'Buscar recursos' })
  await search.click()
  const list = forest.getByRole('tabpanel').getByRole('list')
  const tabs = forest.getByRole('tablist')
  const header = forest.getByRole('heading')
  for (const tab of ['Recursos', 'Caçada']) {
    await forest.getByRole('tab', { name: tab }).click()
    const initialTabs = await tabs.boundingBox()
    const initialHeader = await header.boundingBox()
    await list.hover()
    await page.mouse.wheel(0, 600)
    await expect
      .poll(() => list.evaluate((node) => node.scrollTop))
      .toBeGreaterThan(0)
    await expect(list.getByRole('listitem').last()).toBeInViewport({
      ratio: 0.95,
    })
    expect(await tabs.boundingBox()).toEqual(initialTabs)
    expect(await header.boundingBox()).toEqual(initialHeader)
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(568)
    if (tab === 'Recursos') {
      await search.click()
      await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBe(0)
    }
  }
})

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
    const location = page.getByRole('region', { name: place, exact: true })
    await location.getByRole('button', { name: 'Buscar recursos' }).click()
    await location
      .getByRole('button', { name: new RegExp('^' + material) })
      .click()
    await expect(page.getByRole('dialog', { name: material })).toBeVisible()
    await page.keyboard.press('Escape')
    await location
      .getByRole('button', { name: 'Voltar aos arredores', exact: true })
      .click()
  }

  await outdoors.getByRole('button', { name: /^Jardim/ }).click()
  const garden = page.getByRole('region', { name: 'Jardim', exact: true })
  await garden.getByRole('button', { name: 'Buscar recursos' }).click()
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
  await garden
    .getByRole('button', { name: 'Voltar aos arredores', exact: true })
    .click()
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
  const garden = page.getByRole('region', { name: 'Jardim', exact: true })
  await garden.getByRole('button', { name: 'Buscar recursos' }).click()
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
