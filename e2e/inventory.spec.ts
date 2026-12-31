import {
  acknowledgeFixtureAchievements,
  loginFixtureAccount,
} from './account-fixture'
import { randomBytes, randomUUID } from 'node:crypto'
import { access } from 'node:fs/promises'
import { resolve } from 'node:path'
import process from 'node:process'
import { createPool } from '../apps/api/src/database'
import { expect, test as base, type Page } from '@playwright/test'

const test = base.extend<{ inventorySession: string }>({
  inventorySession: async ({ playwright, baseURL }, use) => {
    const state = process.env.WAYOFLIGHT_E2E_INVENTORY_STATE!
    const exists = await access(state).then(
      () => true,
      () => false,
    )
    if (!exists) {
      const request = await playwright.request.newContext({ baseURL })
      try {
        await loginFixtureAccount(request, new URL(baseURL!).origin)
        await request.storageState({ path: state })
      } finally {
        await request.dispose()
      }
    }
    await use(state)
  },
  storageState: async ({ inventorySession }, use) => {
    await use(inventorySession)
  },
})

test.beforeEach(async ({ page, baseURL }, info) => {
  const headers = { origin: new URL(baseURL!).origin }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  })
  await page.setViewportSize({ width: 320, height: 800 })
  const suffix = randomBytes(6).toString('hex')
  const previous = await page.request.get('/api/characters/me')
  expect(previous.status()).toBe(200)
  const { character } = await previous.json()
  const name =
    'Bag' + suffix.replace(/\d/g, (digit) => 'ABCDEFGHIJ'[Number(digit)]!)
  const created = await page.request.post('/api/characters', {
    headers,
    data: {
      name,
      modelId: 'male-01',
      replaceCharacterId: character?.id ?? null,
    },
  })
  expect(created.status()).toBe(201)
  await acknowledgeFixtureAchievements(page.request, headers.origin)
  const connection = process.env.E2E_DATABASE_URL
  if (!connection)
    throw new Error(
      'E2E_DATABASE_URL must point to the disposable E2E database',
    )
  const pool = createPool(connection, { schema: 'public' })
  try {
    const { character } = await created.json()
    await pool.query(
      `INSERT INTO character_items (id, character_id, item_id, quantity, created_at)
       SELECT id, $1, item, quantity, statement_timestamp() + position * interval '1 millisecond'
       FROM unnest($2::uuid[], $3::text[], $4::int[]) WITH ORDINALITY AS items(id, item, quantity, position)`,
      [
        character.id,
        Array.from({ length: 6 }, () => randomUUID()),
        [
          'weapon_simple_sword',
          'armor_simple',
          'cons_health_potion',
          'cons_experience',
          'weapon_iron_axe',
          'armor_iron',
        ],
        [1, 1, 5, 9000, 1, 1],
      ],
    )
    if (info.title.startsWith('displays and equips the Simple Bow')) {
      await pool.query(
        "INSERT INTO character_items (id, character_id, item_id, quantity) VALUES ($1, $2, 'weapon_simple_bow', 1)",
        [randomUUID(), character.id],
      )
    }
    if (
      !info.title.startsWith('renders') &&
      !info.title.startsWith('validates progression')
    )
      await pool.query('UPDATE characters SET current_hp = 5 WHERE id = $1', [
        character.id,
      ])
  } finally {
    await pool.end()
  }
})

async function capture(page: Page, name: string) {
  const directory = process.env.INVENTORY_REVIEW_DIR
  if (directory)
    await page.screenshot({
      path: resolve(directory, `${name}.png`),
      animations: 'disabled',
    })
}

async function openInventory(page: Page) {
  await page.goto('/game')
  const navbar = page.getByRole('banner', { name: 'Painel do jogador' })
  const open = navbar.getByRole('button', { name: 'Inventário' })
  const bag = page.getByRole('dialog', { name: 'Inventário' })
  const items = bag.getByRole('list', { name: 'Itens', exact: true })
  const gear = bag.getByRole('list', { name: 'Equipamentos' })
  await open.click()
  return { navbar, open, bag, items, gear }
}

test('renders the inventory fixture and persists equipment across reloads', async ({
  page,
}) => {
  const { navbar, open, bag, items, gear } = await openInventory(page)
  await expect(navbar.getByRole('progressbar', { name: 'Vida' })).toHaveText(
    '100/100',
  )
  await expect(bag.getByText('6 itens')).toBeVisible()
  await expect(items.getByRole('listitem')).toHaveCount(10)
  await expect(items.getByRole('button')).toHaveCount(6)
  const potions = items.getByRole('button', { name: /Poção P/ })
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
    expect(bounds.width / (slotBounds.width - 2)).toBeCloseTo(0.6, 2)
    expect(bounds.height).toBeCloseTo(bounds.width, 1)
    await expect(placeholder).toHaveCSS('color', 'rgb(184, 155, 123)')
  }
  await capture(page, '01-inventario-inicial-320')

  const sword = page.getByRole('dialog', { name: 'Espada Simples' })
  await items.getByRole('button', { name: 'Espada Simples' }).click()
  await expect
    .poll(() =>
      sword.evaluate(
        (node) => getComputedStyle(node, '::backdrop').backgroundColor,
      ),
    )
    .toBe('rgba(12, 8, 5, 0.75)')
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
    'rgb(184, 155, 123)',
  )
  await expect(comparison.locator('svg')).toHaveCSS(
    'color',
    'rgb(184, 155, 123)',
  )
  await expect(sword.getByText('30 (0)', { exact: true }).first()).toHaveCSS(
    'color',
    'rgb(184, 155, 123)',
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
  await capture(page, '02-detalhe-espada-320')
  await equip.click()
  await expect(bag.getByText('5 itens')).toBeVisible()

  await items.getByRole('button', { name: 'Armadura Simples' }).click()
  const armor = page.getByRole('dialog', { name: 'Armadura Simples' })
  await expect(armor.getByText('33 (+3)', { exact: true })).toBeVisible()
  await capture(page, '03-detalhe-armadura-320')
  await armor.getByRole('button', { name: 'Equipar' }).click()
  await expect(bag.getByText('4 itens')).toBeVisible()
  await capture(page, '04-equipamentos-320')
  await page.reload()
  await open.click()
  await gear.getByRole('button', { name: 'Espada Simples' }).click()
  const neutral = sword.getByText('33 (0)', { exact: true })
  await expect(neutral).toHaveCount(1)
  await expect(sword.getByText('30 (-3)', { exact: true })).toBeVisible()
  for (const attribute of await neutral.all()) {
    await expect(attribute).toHaveCSS('color', 'rgb(184, 155, 123)')
  }
  await expect(sword.getByRole('button', { name: 'Descartar' })).toHaveCount(0)
  await capture(page, '05-espada-equipada-320')
  await sword.getByRole('button', { name: 'Desequipar' }).click()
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
    await capture(page, `08-footer-${width}`)
    await swordFooter.getByRole('button', { name: 'Voltar' }).click()
  }

  await expect(
    items.getByRole('button', { name: 'Espada Simples' }),
  ).toBeVisible()
})

test('consumes and discards selected quantities with confirmation and persistence', async ({
  page,
}) => {
  const { bag, items } = await openInventory(page)
  await items.getByRole('button', { name: 'Armadura Simples' }).click()
  await page
    .getByRole('dialog', { name: 'Armadura Simples' })
    .getByRole('button', { name: 'Equipar' })
    .click()
  const potions = items.getByRole('button', { name: /Poção P/ })
  await potions.click()
  const potion = page.getByRole('dialog', { name: 'Poção P' })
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
  await expect(potion.getByText('30 HP', { exact: true })).toHaveCSS(
    'color',
    'rgb(117, 154, 40)',
  )
  await capture(page, '11-pocao-slider-inicial-320')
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
  await capture(page, '12-pocao-slider-tres-320')
  await slider.press('End')
  await expect(slider).toHaveValue('5')
  const use = potion.getByRole('button', { name: 'Consumir' })
  await expect(use).toHaveAttribute('data-variant', 'solid')
  await expect(use).toBeDisabled()
  await expect(potion.getByRole('button', { name: 'Descartar' })).toBeEnabled()
  await slider.press('Home')
  await slider.press('ArrowRight')
  await expect(slider).toHaveValue('2')
  await expect(potion.getByText('30 HP', { exact: true })).toBeVisible()
  await expect(potion.getByRole('heading', { name: 'Atributos' })).toHaveCount(
    0,
  )
  await capture(page, '14-pocao-slider-dois-320')
  await use.click()
  const consumeTwo = page.getByRole('dialog', { name: 'Consumir itens?' })
  await expect(consumeTwo).toHaveAccessibleDescription('Poção P x2')
  await capture(page, '15-confirmacao-consumo-320')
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
  await expect
    .poll(
      async () =>
        (await (await page.request.get('/api/characters/me')).json()).character
          .currentHp,
    )
    .toBe(65)
  await expect(potion.getByRole('slider')).toHaveAttribute('max', '3')
  await expect(selection).toHaveText('1x')
  await capture(page, '06-pocao-apos-consumo-320')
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
  await expect(confirm).toHaveAccessibleDescription('Poção P x2')
  await capture(page, '07-confirmacao-descarte-320')
  await page.keyboard.press('Escape')
  await expect(discardPotion).toBeFocused()
  expect(writeRequests).toBe(0)
  await expect(slider).toHaveValue('2')
  await discardPotion.click()
  await confirm.getByRole('button', { name: 'Descartar' }).click()
  await expect(potion.getByRole('slider')).toHaveAttribute('max', '1')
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
})

test('confirms equipment discard and persists the result', async ({
  page,
  baseURL,
}) => {
  const headers = { origin: new URL(baseURL!).origin }
  const initial = await page.request.get('/api/characters/me')
  expect(initial.status()).toBe(200)
  let state = (await initial.json()).character
  const swordEntry = state.inventory.find(
    (item: { type: string }) => item.type === 'weapon',
  )
  const armorEntry = state.inventory.find(
    (item: { type: string }) => item.type === 'armor',
  )
  const potionEntry = state.inventory.find(
    (item: { type: string }) => item.type === 'consumable',
  )
  const preparation = [
    ['equip', swordEntry.id],
    ['equip', armorEntry.id],
    ['unequip', swordEntry.id],
    ['use', potionEntry.id, 2],
    ['discard', potionEntry.id, 2],
    ['use', potionEntry.id, 1],
  ] as const
  for (const [action, entryId, quantity] of preparation) {
    const result = await page.request.post(
      `/api/characters/me/inventory/${action}`,
      {
        headers,
        data: {
          characterId: state.id,
          entryId,
          revision: state.inventoryRevision,
          quantity,
        },
      },
    )
    expect(result.status()).toBe(200)
    state = (await result.json()).character
  }

  const { open, bag, items } = await openInventory(page)
  const sword = page.getByRole('dialog', { name: 'Espada Simples' })
  await page.setViewportSize({ width: 375, height: 812 })
  await items.getByRole('button', { name: 'Espada Simples' }).click()
  await sword.getByRole('button', { name: 'Descartar' }).click()
  const single = page.getByRole('dialog', { name: 'Descartar item?' })
  await expect(single).toHaveAccessibleDescription('Espada Simples')
  await expect(
    single.getByRole('button', { name: 'Descartar' }),
  ).toHaveAttribute('data-variant', 'outline')
  await capture(page, '09-descarte-equipamento-375')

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
    await capture(page, '10-descarte-em-andamento-375')
  } finally {
    gate.resolve()
  }
  await expect(bag.getByText('3 itens')).toBeVisible()
  await page.reload()
  await open.click()
  await expect(bag.getByText('3 itens')).toBeVisible()

  const response = await page.request.get('/api/characters/me')
  expect(response.status()).toBe(200)
  const { character } = await response.json()
  expect(character).toMatchObject({
    currentHp: 95,
    strength: 30,
    defense: 33,
    inventoryRevision: 7,
    equipment: { weapon: null, armor: { name: 'Armadura Simples' } },
    inventory: expect.arrayContaining([
      expect.objectContaining({ itemId: 'cons_experience', quantity: 9000 }),
    ]),
  })
})

test('caps healing at maximum HP and keeps the remaining potion', async ({
  page,
}) => {
  const { items } = await openInventory(page)
  await items.getByRole('button', { name: /Poção P/ }).click()
  const potion = page.getByRole('dialog', { name: 'Poção P' })
  const slider = potion.getByRole('slider', {
    name: 'Quantidade',
  })

  const use = potion.getByRole('button', { name: 'Consumir' })
  const consumeOne = page.getByRole('dialog', { name: 'Consumir item?' })
  async function consumeSingle() {
    await use.click()
    await consumeOne.getByRole('button', { name: 'Consumir' }).click()
  }
  for (let used = 1; used <= 3; used++) {
    await consumeSingle()
    await expect(slider).toHaveAttribute('max', String(5 - used))
  }
  await use.click()
  await expect(consumeOne).toHaveAccessibleDescription('Poção P x1')
  await capture(page, '13-pocao-cura-parcial-320')
  await consumeOne.getByRole('button', { name: 'Consumir' }).click()
  await expect(use).toBeDisabled()
  await expect(slider).toBeDisabled()
  await expect(potion.getByRole('slider')).toHaveAttribute('max', '1')
  await expect(potion.getByText('Sua vida já está cheia.')).toHaveCount(0)
  await expect(potion.getByRole('button', { name: 'Descartar' })).toBeEnabled()
  await capture(page, '16-vida-cheia-320')
})

test('refreshes a stale confirmation when an item disappears in another session', async ({
  page,
  baseURL,
}) => {
  const { items, bag } = await openInventory(page)
  await items.getByRole('button', { name: /Poção P/ }).click()
  const potion = page.getByRole('dialog', { name: 'Poção P' })
  await potion.getByRole('button', { name: 'Consumir' }).click()
  const confirm = page.getByRole('dialog', { name: 'Consumir item?' })
  const { character } = await (
    await page.request.get('/api/characters/me')
  ).json()
  const entry = character.inventory.find(
    (item: { type: string }) => item.type === 'consumable',
  )
  const discarded = await page.request.post(
    '/api/characters/me/inventory/discard',
    {
      headers: { origin: new URL(baseURL!).origin },
      data: {
        characterId: character.id,
        entryId: entry.id,
        revision: character.inventoryRevision,
        quantity: 5,
      },
    },
  )
  expect(discarded.status()).toBe(200)
  await confirm.getByRole('button', { name: 'Consumir' }).click()
  await expect(confirm).toHaveCount(0)
  await expect(potion).toHaveCount(0)
  await expect(bag.getByText('5 itens')).toBeVisible()
  await expect(bag.getByRole('progressbar', { name: 'Vida' })).toHaveText(
    '5/100',
  )
})

test('reconciles a committed consumption after losing the response', async ({
  page,
}) => {
  const { items } = await openInventory(page)
  await items.getByRole('button', { name: /Poção P/ }).click()
  const potion = page.getByRole('dialog', { name: 'Poção P' })
  let attempts = 0
  await page.route('**/inventory/use', async (route) => {
    attempts++
    expect((await route.fetch()).status()).toBe(200)
    await route.abort()
  })
  await potion.getByRole('button', { name: 'Consumir' }).click()
  const confirm = page.getByRole('dialog', { name: 'Consumir item?' })
  await confirm.getByRole('button', { name: 'Consumir' }).click()
  await expect(confirm).toHaveCount(0)
  await expect(potion.getByRole('slider')).toHaveAttribute('max', '4')
  const { character } = await (
    await page.request.get('/api/characters/me')
  ).json()
  expect(character.currentHp).toBe(35)
  expect(attempts).toBe(1)
})

test('validates progression and keeps excess stars at the level cap', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const { bag, items, gear, open, navbar } = await openInventory(page)
  const xp = bag.getByRole('progressbar', { name: 'Experiência' })
  const stars = items.getByRole('button', { name: /Experiência, / })
  const detail = page.getByRole('dialog', { name: 'Experiência' })
  const overlay = page.getByRole('dialog', { name: 'Novo nível' })
  const quantity = detail.getByRole('slider', { name: 'Quantidade' })
  const consume = detail.getByRole('button', { name: 'Consumir', exact: true })

  await expect(stars).toContainText('x9000')
  await expect(
    bag.locator('header').getByText('Inventário', { exact: true }),
  ).toBeVisible()
  await expect(bag.locator('header').getByText(/^Bag/)).toHaveCount(0)
  await capture(page, 'progression-01-kit')
  await items.getByRole('button', { name: 'Machado de Ferro' }).click()
  const axe = page.getByRole('dialog', { name: 'Machado de Ferro' })
  await expect(axe.getByText('26 (-4)', { exact: true })).toBeVisible()
  await capture(page, 'progression-02-penalty')
  await axe.getByRole('button', { name: 'Equipar' }).click()
  await items.getByRole('button', { name: 'Armadura de Ferro' }).click()
  await page
    .getByRole('dialog', { name: 'Armadura de Ferro' })
    .getByRole('button', { name: 'Equipar' })
    .click()
  await stars.click()
  await expect(detail.getByRole('textbox')).toHaveCount(0)
  await expect(detail.getByText('1 XP', { exact: true })).toHaveCSS(
    'color',
    'rgb(117, 154, 40)',
  )
  await expect(detail.getByRole('heading', { name: 'Atributos' })).toHaveCount(
    0,
  )
  const track = (await quantity.boundingBox())!
  await page.mouse.move(track.x + 8, track.y + track.height / 2)
  await page.mouse.down()
  await page.mouse.move(
    track.x + 8 + ((8700 - 1) / (9000 - 1)) * (track.width - 16) - 3,
    track.y + track.height / 2,
    { steps: 10 },
  )
  await page.mouse.up()
  await expect(quantity).toHaveValue('8700')
  await capture(page, 'progression-08-snap')
  await quantity.press('ArrowRight')
  await expect(quantity).toHaveValue('8701')
  await quantity.press('End')
  await expect(quantity).toHaveValue('9000')
  await expect(consume).toBeDisabled()
  await expect(detail.getByRole('button', { name: 'Descartar' })).toBeEnabled()
  await capture(page, 'progression-03-batch-limit')

  async function spend(amount: string) {
    await quantity.fill(amount)
    await consume.click()
    const confirmation = page.getByRole('dialog', { name: 'Consumir itens?' })
    await expect(confirmation).toHaveAccessibleDescription(
      `Experiência x${Number(amount).toLocaleString('pt-BR')}`,
    )
    if (amount === '8550') await capture(page, 'progression-07-confirmation')
    await confirmation.getByRole('button', { name: 'Consumir' }).click()
  }

  await spend('10')
  await expect(xp).toHaveText('10/20')
  await expect(overlay).toHaveCount(0)
  await spend('10')
  await expect(overlay.getByText('104', { exact: true })).toBeVisible()
  await expect(overlay.locator('svg.lucide-chevron-right')).toHaveCount(3)
  await capture(page, 'progression-04-level-up')
  await page.keyboard.press('Escape')
  await expect(xp).toHaveText('0/40')
  await spend('130')
  await expect(overlay.getByText('4', { exact: true })).toBeVisible()
  await overlay.getByRole('button', { name: 'Toque para continuar' }).click()
  await expect(xp).toHaveText('30/80')

  await spend('8550')
  await expect(overlay.getByText('30', { exact: true })).toBeVisible()
  await capture(page, 'progression-05-level-cap')
  for (const width of [320, 430, 1440]) {
    await page.setViewportSize({ width, height: 812 })
    await expect(overlay.getByText('Vida máxima')).toBeInViewport()
    await capture(page, `progression-level-cap-${width}`)
  }
  await page.setViewportSize({ width: 375, height: 812 })
  await page.keyboard.press('Escape')
  await expect(detail.getByText('Nível máximo atingido.')).toHaveCount(0)
  await expect(consume).toBeDisabled()
  await capture(page, 'progression-06-unused-stars')
  await page.reload()
  await expect(overlay).toHaveCount(0)
  await expect(
    navbar.getByRole('progressbar', { name: 'Experiência' }),
  ).toHaveText('Máx.')
  await open.click()
  await expect(stars).toContainText('x300')
  await gear.getByRole('button', { name: 'Machado de Ferro' }).click()
  await expect(axe.getByText('44,5 (-10)', { exact: true })).toBeVisible()
  await axe.getByRole('button', { name: 'Desequipar' }).click()
  await expect(axe).toHaveCount(0)
  const { character } = await (
    await page.request.get('/api/characters/me')
  ).json()
  expect(character).toMatchObject({
    level: 30,
    experience: 0,
    experienceForNextLevel: null,
    currentHp: 216,
    maxHp: 216,
    strength: 44.5,
    defense: 45.25,
    speed: 28,
  })
})

test('shows one close action when unequipping with a full backpack', async ({
  page,
  baseURL,
}) => {
  const { character } = await (
    await page.request.get('/api/characters/me')
  ).json()
  const sword = character.inventory.find(
    (item: { itemId: string }) => item.itemId === 'weapon_simple_sword',
  )
  const equipped = await page.request.post(
    '/api/characters/me/inventory/equip',
    {
      headers: { origin: new URL(baseURL!).origin },
      data: {
        characterId: character.id,
        entryId: sword.id,
        revision: character.inventoryRevision,
      },
    },
  )
  expect(equipped.status()).toBe(200)
  const { gear, items, bag } = await openInventory(page)
  await gear.getByRole('button', { name: 'Espada Simples' }).click()
  const detail = page.getByRole('dialog', { name: 'Espada Simples' })
  const unequip = detail.getByRole('button', { name: 'Desequipar' })
  await expect(unequip).toHaveAttribute('data-variant', 'outline')
  const requests: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/inventory/unequip'))
      requests.push(request.url())
  })
  const pool = createPool(process.env.E2E_DATABASE_URL!, { schema: 'public' })
  try {
    await pool.query(
      `INSERT INTO character_items (id, character_id, item_id, quantity)
       SELECT gen_random_uuid(), $1, 'weapon_simple_sword', 1 FROM generate_series(1, 5)`,
      [character.id],
    )
  } finally {
    await pool.end()
  }
  await unequip.click()
  const notice = page.getByRole('dialog', { name: 'Mochila cheia' })
  const close = notice.getByRole('button', { name: 'Fechar' })
  await expect(notice.getByRole('button')).toHaveCount(1)
  await expect(close).toBeFocused()
  expect(requests).toHaveLength(1)
  await close.click()
  await unequip.click()
  await expect(close).toBeFocused()
  await capture(page, 'progression-09-full-backpack')
  await close.click()
  await expect(unequip).toBeFocused()
  expect(requests).toHaveLength(1)
  await page.keyboard.press('Escape')
  await items.getByRole('button', { name: 'Machado de Ferro' }).click()
  await page
    .getByRole('dialog', { name: 'Machado de Ferro' })
    .getByRole('button', { name: 'Equipar' })
    .click()
  await expect(bag.getByText('10 itens')).toBeVisible()
  await items.getByRole('button', { name: 'Espada Simples' }).first().click()
  await detail.getByRole('button', { name: 'Descartar' }).click()
  await page
    .getByRole('dialog', { name: 'Descartar item?' })
    .getByRole('button', { name: 'Descartar' })
    .click()
  await expect(bag.getByText('9 itens')).toBeVisible()
  await gear.getByRole('button', { name: 'Machado de Ferro' }).click()
  await page
    .getByRole('dialog', { name: 'Machado de Ferro' })
    .getByRole('button', { name: 'Desequipar' })
    .click()
  await expect(bag.getByText('10 itens')).toBeVisible()
  expect(requests).toHaveLength(2)
})

test('displays and equips the Simple Bow', async ({ page }) => {
  const { items, gear } = await openInventory(page)
  const slot = items.getByRole('button', { name: 'Arco Simples', exact: true })
  await expect(slot.locator('img')).toHaveAttribute('src', /adventure_bow/)
  await slot.click()
  const bow = page.getByRole('dialog', { name: 'Arco Simples', exact: true })
  await expect(bow.getByText('32 (+2)', { exact: true })).toBeVisible()
  await expect(bow.getByText('33 (+3)', { exact: true })).toBeVisible()
  await bow.getByRole('button', { name: 'Equipar', exact: true }).click()
  await expect(
    gear.getByRole('button', { name: 'Arco Simples', exact: true }),
  ).toBeVisible()
})
