import { grantAchievement } from '../apps/api/src/modules/achievements/grant-achievement'
import { randomUUID } from 'node:crypto'
import process from 'node:process'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { createPool } from '../apps/api/src/database'
import { loginFixtureAccount } from './account-fixture'

test('builds equipment and a batch through the city blacksmith', async ({
  page,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin
  const suffix = await loginFixtureAccount(page.request, origin)
  const name =
    'Fer' + suffix.replace(/[0-9]/g, (digit) => 'ABCDEFGHIJ'[Number(digit)]!)
  const creation = await page.request.post('/api/characters', {
    headers: { origin },
    data: { name, modelId: 'male-01', replaceCharacterId: null },
  })
  expect(creation.status()).toBe(201)
  const { character } = await creation.json()
  const pool = createPool(process.env.E2E_DATABASE_URL!, { schema: 'public' })
  try {
    await pool.query(
      'DELETE FROM character_achievements WHERE character_id = $1',
      [character.id],
    )
    for (const [itemId, quantity] of [
      ['mat_wood', 2],
      ['mat_stone', 2],
      ['mat_flax', 6],
    ] as const) {
      await pool.query(
        'INSERT INTO character_items (id, character_id, item_id, quantity) VALUES ($1, $2, $3, $4)',
        [randomUUID(), character.id, itemId, quantity],
      )
    }
  } finally {
    await pool.end()
  }

  const review = process.env.WAYOFLIGHT_CRAFT_REVIEW_DIR
  async function capture(name: string) {
    if (review)
      await page.screenshot({
        path: resolve(review, name + '.png'),
        animations: 'disabled',
      })
  }

  await page.goto('/game/city')
  const smith = page.getByRole('button', { name: /^Ferreiro / })
  const catalogRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/me/crafting'))
      catalogRequests.push(request.method())
  })
  await smith.click()
  const smithSheet = page.getByRole('dialog', { name: 'Ferreiro', exact: true })
  await expect(smithSheet).toBeVisible()
  await expect(smithSheet.getByRole('tab')).toHaveCount(0)
  await smithSheet.getByRole('button', { name: 'Voltar' }).click()
  await expect(smith).toBeFocused()
  expect(catalogRequests).toEqual([])

  const market = page.getByRole('button', { name: /^Mercado / })
  await market.click()
  await expect(page).toHaveURL(/\/game\/city\/market$/)
  const catalog = page.getByRole('region', { name: 'Mercado', exact: true })
  await expect(
    catalog.getByRole('heading', { name: 'Mercado', exact: true }),
  ).toBeVisible()
  await expect(catalog.locator('img').first()).toHaveAttribute(
    'src',
    /market_stall\.webp$/,
  )
  await expect(catalog.getByRole('tab')).toHaveText([
    'Equipamentos',
    'Materiais',
    'Consumíveis',
  ])

  const shelf = catalog.getByRole('region', { name: 'Itens na bancada' })
  await expect(
    catalog.getByText('Toque em um item na bancada para ver os detalhes.'),
  ).toBeVisible()
  await expect(
    shelf.getByRole('button', { name: 'Espada Simples' }),
  ).toBeVisible()
  await capture('01-mercado')

  // Paginate to Armadura Simples (page 3, index 8 in equipment)
  const nextPage = catalog.getByRole('button', {
    name: 'Próxima página da bancada',
  })
  await nextPage.click()
  await nextPage.click()
  await shelf.getByRole('button', { name: 'Armadura Simples' }).click()
  await catalog
    .getByRole('list')
    .getByRole('button', { name: /Armadura Simples/ })
    .click()
  const armor = page.getByRole('dialog', { name: 'Armadura Simples' })
  await expect(armor.getByText('0/2', { exact: true })).toBeVisible()
  await expect(armor.getByText('Materiais insuficientes.')).toHaveCount(0)
  await expect(armor.getByRole('button', { name: 'Construir' })).toBeDisabled()
  await armor.getByRole('button', { name: 'Voltar' }).click()

  // Return to page 1 and craft Espada Simples
  const prevPage = catalog.getByRole('button', {
    name: 'Página anterior da bancada',
  })
  await prevPage.click()
  await prevPage.click()
  await shelf.getByRole('button', { name: 'Espada Simples' }).click()
  const swordRow = catalog
    .getByRole('list')
    .getByRole('button', { name: /Espada Simples/ })
  await expect(swordRow).toBeVisible()
  await swordRow.click()
  const sword = page.getByRole('dialog', { name: 'Espada Simples' })
  const requirements = sword.getByRole('list', { name: 'Requisitos' })
  await expect(requirements.getByRole('listitem')).toHaveCount(2)
  await expect(requirements.getByText('2/2')).toHaveCount(2)
  await expect(sword.getByRole('slider')).toHaveCount(0)
  await capture('02-requisitos')
  let granted = false
  await page.route('**/api/characters/me/crafting', async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    const result = await route.fetch()
    await new Promise((resolve) => setTimeout(resolve, 500))
    if (granted || !result.ok()) return route.fulfill({ response: result })
    granted = true
    const database = createPool(process.env.E2E_DATABASE_URL!, {
      schema: 'public',
    })
    const client = await database.connect()
    try {
      await client.query('BEGIN')
      const revision = await grantAchievement(
        client,
        character.id,
        'foundation_stone',
      )
      await client.query('COMMIT')
      const json = await result.json()
      json.character.achievementsRevision = revision
      await route.fulfill({ response: result, json })
    } finally {
      client.release()
      await database.end()
    }
  })
  const response = page
    .waitForResponse(
      (reply) =>
        reply.url().endsWith('/me/crafting') &&
        reply.request().method() === 'POST',
    )
    .then((reply) => {
      expect(reply.ok()).toBe(true)
      return Date.now()
    })
  await sword.getByRole('button', { name: 'Construir' }).click()
  const activity = page.getByRole('dialog').filter({ hasText: 'Construindo' })
  await expect(activity.getByRole('img')).toHaveAttribute(
    'src',
    /market_stall\.webp$/,
  )
  await capture('03-construindo')
  const acquired = page.getByRole('dialog', {
    name: 'Item obtido',
    exact: true,
  })
  await expect(
    acquired.getByText('Espada Simples', { exact: true }),
  ).toBeVisible()
  expect(Date.now() - (await response)).toBeGreaterThanOrEqual(1900)
  const notice = page.getByRole('dialog', { name: 'Nova conquista' })
  await expect(notice).toBeHidden()
  await capture('04-item-obtido')
  await acquired
    .getByRole('button', { name: 'Toque para continuar' })
    .press('Enter')
  await expect(notice.getByText('Pedra Fundamental')).toBeVisible()
  await notice.getByRole('button', { name: 'Toque para continuar' }).click()
  await expect(notice).toBeHidden()
  await expect(swordRow).toBeFocused()

  await catalog.getByRole('tab', { name: 'Materiais' }).click()
  await shelf.getByRole('button', { name: 'Fibra' }).click()
  await catalog.getByRole('list').getByRole('button', { name: /Fibra/ }).click()
  const fiber = page.getByRole('dialog', { name: 'Fibra' })
  await fiber.getByRole('slider').press('End')
  await expect(fiber.getByText('6/6', { exact: true })).toBeVisible()
  await fiber.getByRole('button', { name: 'Construir' }).click()
  const batch = page.getByRole('dialog', { name: 'Itens obtidos' })
  await expect(batch.getByText('Fibra ×3', { exact: true })).toBeVisible()
  await batch
    .getByRole('button', { name: 'Toque para continuar' })
    .press('Enter')
  await expect(catalog.getByRole('tab', { name: 'Materiais' })).toHaveAttribute(
    'aria-selected',
    'true',
  )

  await page.reload()
  const persisted = await page.request.get('/api/characters/me')
  expect((await persisted.json()).character.inventory).toEqual([
    expect.objectContaining({ itemId: 'weapon_simple_sword', quantity: 1 }),
    expect.objectContaining({ itemId: 'mat_fiber', quantity: 3 }),
  ])
})
