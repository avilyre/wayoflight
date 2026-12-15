import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import process from 'node:process'
import { expect, test } from '@playwright/test'

test('equips, consumes and permanently discards items with server persistence', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  })
  await page.setViewportSize({ width: 320, height: 800 })
  const origin = new URL(test.info().project.use.baseURL!).origin
  const suffix = randomBytes(6).toString('hex')
  const credentials = { username: `bag_${suffix}`, password: 'travel123' }
  const headers = { origin }
  expect(
    (
      await page.request.post('/api/auth/register', {
        headers,
        data: { ...credentials, passwordConfirmation: credentials.password },
      })
    ).status(),
  ).toBe(201)
  expect(
    (
      await page.request.post('/api/auth/login', { headers, data: credentials })
    ).status(),
  ).toBe(200)
  const name =
    'Bag' + suffix.replace(/\d/g, (digit) => 'ABCDEFGHIJ'[Number(digit)]!)
  expect(
    (
      await page.request.post('/api/characters', {
        headers,
        data: { name, modelId: 'male-01', replaceCharacterId: null },
      })
    ).status(),
  ).toBe(201)

  async function capture(name: string) {
    const directory = process.env.INVENTORY_REVIEW_DIR
    if (directory)
      await page.screenshot({
        path: resolve(directory, `${name}.png`),
        animations: 'disabled',
      })
  }

  await page.goto('/game')
  const navbar = page.getByRole('banner', { name: 'Painel do jogador' })
  const open = navbar.getByRole('button', { name: 'Inventário' })
  const bag = page.getByRole('dialog', { name: 'Inventário' })
  const items = bag.getByRole('list', { name: 'Itens', exact: true })
  const gear = bag.getByRole('list', { name: 'Equipamentos' })
  await expect(navbar.getByRole('progressbar', { name: 'Vida' })).toHaveText(
    '5/100',
  )
  await open.click()
  await expect(bag.getByText('3 itens')).toBeVisible()
  await expect(items.getByRole('listitem')).toHaveCount(10)
  await expect(items.getByRole('button')).toHaveCount(3)
  const potions = items.getByRole('button', { name: /Poção de Vida/ })
  const count = potions.getByText('x5')
  await expect(count).toBeVisible()
  await expect(count).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  const slotBounds = (await potions.boundingBox())!
  const countBounds = (await count.boundingBox())!
  expect(countBounds.y + countBounds.height).toBeLessThanOrEqual(
    slotBounds.y + slotBounds.height,
  )
  const artwork = (await potions.locator('img').boundingBox())!
  expect(artwork.width / (slotBounds.width - 2)).toBeCloseTo(0.75, 2)
  const placeholders = gear.locator('svg')
  await expect(placeholders).toHaveCount(2)
  for (const placeholder of await placeholders.all()) {
    const bounds = (await placeholder.boundingBox())!
    expect(bounds.width / (slotBounds.width - 2)).toBeCloseTo(0.65, 2)
    expect(bounds.height).toBeCloseTo(bounds.width, 1)
    await expect(placeholder).toHaveCSS('color', 'rgb(150, 121, 95)')
  }
  await capture('01-inventario-inicial-320')

  const sword = page.getByRole('dialog', { name: 'Espada Simples' })
  await items.getByRole('button', { name: 'Espada Simples' }).click()
  await expect(sword.getByRole('term')).toHaveText([
    'Vida',
    'Força',
    'Velocidade',
    'Defesa',
  ])
  const raised = sword.getByText('33 (+3)', { exact: true })
  await expect(raised).toHaveCSS('color', 'rgb(117, 154, 40)')
  const comparison = raised.locator('..')
  await expect(comparison.getByText('30', { exact: true })).toHaveCSS(
    'color',
    'rgb(150, 121, 95)',
  )
  await expect(comparison.locator('svg')).toHaveCSS(
    'color',
    'rgb(150, 121, 95)',
  )
  await expect(sword.getByText('30 (0)', { exact: true }).first()).toHaveCSS(
    'color',
    'rgb(150, 121, 95)',
  )
  await expect(
    sword.getByRole('heading', { name: /Bônus|Ao equipar|Ao desequipar/ }),
  ).toHaveCount(0)
  const swordFooter = sword.locator('footer')
  const back = swordFooter.getByRole('button', { name: 'Voltar' })
  const equip = swordFooter.getByRole('button', { name: 'Equipar' })
  const discard = swordFooter.getByRole('button', { name: 'Descartar' })
  await expect(equip).toHaveAttribute('data-variant', 'solid')
  await expect(discard).toHaveAttribute('data-variant', 'outline')
  expect((await back.boundingBox())!.x).toBeLessThan(
    (await discard.boundingBox())!.x,
  )
  expect((await discard.boundingBox())!.x).toBeLessThan(
    (await equip.boundingBox())!.x,
  )
  await capture('02-detalhe-espada-320')
  await equip.click()
  await expect(bag.getByText('2 itens')).toBeVisible()

  await items.getByRole('button', { name: 'Armadura Simples' }).click()
  const armor = page.getByRole('dialog', { name: 'Armadura Simples' })
  await expect(armor.getByText('33 (+3)', { exact: true })).toBeVisible()
  await capture('03-detalhe-armadura-320')
  await armor.getByRole('button', { name: 'Equipar' }).click()
  await expect(bag.getByText('1 item')).toBeVisible()
  await capture('04-equipamentos-320')
  await page.reload()
  await open.click()
  await gear.getByRole('button', { name: 'Espada Simples' }).click()
  const neutral = sword.getByText('33 (0)', { exact: true })
  await expect(neutral).toHaveCount(2)
  for (const attribute of await neutral.all()) {
    await expect(attribute).toHaveCSS('color', 'rgb(150, 121, 95)')
  }
  await expect(sword.getByRole('button', { name: 'Descartar' })).toHaveCount(0)
  await capture('05-espada-equipada-320')
  await sword.getByRole('button', { name: 'Desequipar' }).click()

  await potions.click()
  const potion = page.getByRole('dialog', { name: 'Poção de Vida' })
  const selection = potion.getByLabel('Quantidade selecionada')
  const slider = potion.getByRole('slider', {
    name: 'Quantidade',
  })
  const mutations: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/inventory/'))
      mutations.push(request.url())
  })
  await expect(selection).toHaveText('1x')
  await expect(potion.getByText('35/100 (+30)', { exact: true })).toHaveCSS(
    'color',
    'rgb(117, 154, 40)',
  )
  await capture('11-pocao-slider-inicial-320')
  const track = (await slider.boundingBox())!
  await page.mouse.move(track.x + 8, track.y + track.height / 2)
  await page.mouse.down()
  await page.mouse.move(track.x + track.width / 2, track.y + track.height / 2, {
    steps: 8,
  })
  await page.mouse.up()
  await expect(slider).toHaveValue('3')
  await expect(selection).toHaveText('3x')
  expect(mutations).toHaveLength(0)
  await capture('12-pocao-slider-tres-320')
  await slider.press('End')
  await expect(slider).toHaveValue('5')
  const use = potion.getByRole('button', { name: 'Consumir' })
  await expect(use).toHaveAttribute('data-variant', 'solid')
  await expect(use).toBeDisabled()
  await expect(potion.getByRole('button', { name: 'Descartar' })).toBeEnabled()
  await slider.press('Home')
  await slider.press('ArrowRight')
  await expect(slider).toHaveValue('2')
  await expect(potion.getByText('65/100 (+60)', { exact: true })).toBeVisible()
  await capture('14-pocao-slider-dois-320')
  await use.click()
  const consumeTwo = page.getByRole('dialog', { name: 'Consumir itens?' })
  await expect(consumeTwo.getByText('Poção de Vida · 2 unidades')).toBeVisible()
  await expect(consumeTwo.getByText('Vida 5/100 › 65/100 (+60)')).toBeVisible()
  await capture('15-confirmacao-consumo-320')
  await page.keyboard.press('Escape')
  await expect(use).toBeFocused()
  await expect(slider).toHaveValue('2')
  expect(mutations).toHaveLength(0)
  await use.click()
  const consumptionGate = Promise.withResolvers<void>()
  await page.route(
    '**/inventory/use',
    async (route) => {
      await consumptionGate.promise
      await route.continue()
    },
    { times: 1 },
  )
  const request = page.waitForRequest('**/inventory/use')
  try {
    await consumeTwo.getByRole('button', { name: 'Consumir' }).click()
    expect((await request).postDataJSON()).toMatchObject({ quantity: 2 })
    await expect(
      consumeTwo.getByRole('button', { name: 'Consumindo' }),
    ).toBeDisabled()
    await page.keyboard.press('Enter')
    await expect(consumeTwo).toBeVisible()
    expect(mutations).toHaveLength(1)
  } finally {
    consumptionGate.resolve()
  }
  await expect(potion.getByText('65/100', { exact: true })).toBeVisible()
  await expect(potion.getByText('Disponível: 3')).toBeVisible()
  await expect(selection).toHaveText('1x')
  await capture('06-pocao-apos-consumo-320')
  await slider.press('ArrowRight')
  await expect(slider).toHaveValue('2')
  const discardPotion = potion.getByRole('button', { name: 'Descartar' })
  let writeRequests = 0
  page.on('request', (request) => {
    if (request.url().endsWith('/inventory/discard')) writeRequests++
  })
  await discardPotion.click()
  const confirm = page.getByRole('dialog', { name: 'Descartar itens?' })
  const cancel = confirm.getByRole('button', { name: 'Cancelar' })
  await expect(cancel).toBeFocused()
  await expect(confirm.getByText('Poção de Vida · 2 unidades')).toBeVisible()
  await capture('07-confirmacao-descarte-320')
  await page.keyboard.press('Escape')
  await expect(discardPotion).toBeFocused()
  expect(writeRequests).toBe(0)
  await expect(slider).toHaveValue('2')
  await discardPotion.click()
  await confirm.getByRole('button', { name: 'Descartar' }).click()
  await expect(potion.getByText('Disponível: 1')).toBeVisible()
  await expect(selection).toHaveText('1x')
  await expect(slider).toBeDisabled()
  await expect(potion.getByText('Após o uso')).toHaveCount(0)
  await expect(potions.getByText(/x\d/)).toHaveCount(0)
  const consumeOne = page.getByRole('dialog', { name: 'Consumir item?' })
  async function consumeSingle() {
    await use.click()
    await consumeOne.getByRole('button', { name: 'Consumir' }).click()
  }
  await consumeSingle()
  await expect(potion).toHaveCount(0)
  await expect(potions).toHaveCount(0)
  await expect(bag.getByRole('progressbar', { name: 'Vida' })).toHaveText(
    '95/100',
  )
  expect(writeRequests).toBe(1)
  await expect(bag.getByRole('button', { name: 'Voltar' })).toBeFocused()

  for (const width of [375, 430, 844, 1440]) {
    await page.setViewportSize({ width, height: width === 844 ? 390 : 850 })
    await items.getByRole('button', { name: 'Espada Simples' }).click()
    await expect(
      swordFooter.getByRole('button', { name: 'Equipar' }),
    ).toBeInViewport()
    await expect(sword.getByText('33 (+3)', { exact: true })).toBeVisible()
    const dimensions = await sword.evaluate((dialog) => [
      dialog.scrollWidth,
      dialog.clientWidth,
    ])
    expect(dimensions[0]!).toBeLessThanOrEqual(dimensions[1]!)
    await capture(`08-footer-${width}`)
    await swordFooter.getByRole('button', { name: 'Voltar' }).click()
  }

  await page.setViewportSize({ width: 375, height: 812 })
  await items.getByRole('button', { name: 'Espada Simples' }).click()
  await sword.getByRole('button', { name: 'Descartar' }).click()
  const single = page.getByRole('dialog', { name: 'Descartar item?' })
  await expect(single.getByText('Espada Simples · 1 unidade')).toBeVisible()
  await capture('09-descarte-equipamento-375')

  const gate = Promise.withResolvers<void>()
  await page.route(
    '**/inventory/discard',
    async (route) => {
      await gate.promise
      await route.continue()
    },
    { times: 1 },
  )
  await single.getByRole('button', { name: 'Descartar' }).click()
  try {
    await expect(
      single.getByRole('button', { name: 'Descartando' }),
    ).toBeDisabled()
    await expect(
      single.getByRole('button', { name: 'Cancelar' }),
    ).toBeDisabled()
    await capture('10-descarte-em-andamento-375')
  } finally {
    gate.resolve()
  }
  await expect(bag.getByText('0 itens')).toBeVisible()
  await page.reload()
  await open.click()
  await expect(bag.getByText('0 itens')).toBeVisible()

  const response = await page.request.get('/api/characters/me')
  expect(response.status()).toBe(200)
  const { character } = await response.json()
  expect(character).toMatchObject({
    currentHp: 95,
    strength: 30,
    defense: 33,
    inventoryRevision: 7,
    inventory: [],
  })

  expect(
    (
      await page.request.post('/api/characters', {
        headers,
        data: {
          name: name + 'B',
          modelId: 'male-01',
          replaceCharacterId: character.id,
        },
      })
    ).status(),
  ).toBe(201)
  await page.setViewportSize({ width: 320, height: 800 })
  await page.reload()
  await open.click()
  await potions.click()
  for (const hp of ['35/100', '65/100', '95/100']) {
    await consumeSingle()
    await expect(potion.getByText(hp, { exact: true })).toBeVisible()
  }
  await expect(potion.getByText('100/100 (+5)', { exact: true })).toHaveCSS(
    'color',
    'rgb(117, 154, 40)',
  )
  await capture('13-pocao-cura-parcial-320')
  await consumeSingle()
  await expect(potion.getByText('100/100 (0)', { exact: true })).toHaveCSS(
    'color',
    'rgb(150, 121, 95)',
  )
  await expect(use).toBeDisabled()
  await expect(slider).toBeDisabled()
  await expect(potion.getByText('Disponível: 1')).toBeVisible()
  await expect(potion.getByText('Sua vida já está cheia.')).toHaveCount(0)
  await expect(potion.getByRole('button', { name: 'Descartar' })).toBeEnabled()
  await capture('16-vida-cheia-320')
})
