import { randomUUID } from 'node:crypto'
import process from 'node:process'
import { expect, test } from '@playwright/test'
import { createPool } from '../apps/api/src/database'
import { loginFixtureAccount } from './account-fixture'

test('lists an item in My Store, buys it from another account, and formats gold compactly', async ({
  browser,
  page,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin
  const sellerSuffix = await loginFixtureAccount(page.request, origin)
  const sellerName =
    'Ven' +
    sellerSuffix.replace(/[0-9]/g, (digit) => 'ABCDEFGHIJ'[Number(digit)]!)
  const sellerCreated = await page.request.post('/api/characters', {
    headers: { origin },
    data: { name: sellerName, modelId: 'male-01', replaceCharacterId: null },
  })
  expect(sellerCreated.status()).toBe(201)
  const { character: seller } = await sellerCreated.json()

  const buyerContext = await browser.newContext({ baseURL })
  const buyerPage = await buyerContext.newPage()
  const buyerSuffix = await loginFixtureAccount(buyerPage.request, origin)
  const buyerName =
    'Com' +
    buyerSuffix.replace(/[0-9]/g, (digit) => 'ABCDEFGHIJ'[Number(digit)]!)
  const buyerCreated = await buyerPage.request.post('/api/characters', {
    headers: { origin },
    data: { name: buyerName, modelId: 'male-01', replaceCharacterId: null },
  })
  expect(buyerCreated.status()).toBe(201)
  const { character: buyer } = await buyerCreated.json()

  const pool = createPool(process.env.E2E_DATABASE_URL!, { schema: 'public' })
  try {
    await pool.query(
      'DELETE FROM character_achievements WHERE character_id = ANY($1::uuid[])',
      [[seller.id, buyer.id]],
    )
    await pool.query(
      'INSERT INTO character_items (id, character_id, item_id, quantity) VALUES ($1, $2, $3, $4)',
      [randomUUID(), seller.id, 'mat_wood', 10],
    )
    await pool.query('UPDATE characters SET gold = 1500 WHERE id = $1', [
      buyer.id,
    ])
  } finally {
    await pool.end()
  }

  // Seller opens Market -> Meu Comércio -> lists 10 wood at 5 gold each
  await page.goto('/game/city/market')
  await page.getByRole('button', { name: 'Meu Comércio' }).click()
  await expect(page).toHaveURL(/\/game\/city\/market\/store$/)
  await expect(
    page.getByRole('tab', { name: 'Disponíveis', selected: true }),
  ).toBeVisible()

  await page.getByRole('button', { name: /Graveto/ }).click()
  const sellDialog = page.getByRole('dialog', { name: 'Graveto' })
  await sellDialog.getByRole('slider').press('End')
  await sellDialog.getByRole('textbox', { name: 'Preço em ouro' }).fill('5')
  await sellDialog.getByRole('button', { name: 'Vender' }).click()
  const confirmSell = page.getByRole('dialog', { name: 'Colocar à venda?' })
  await confirmSell.getByRole('button', { name: 'Vender' }).click()

  // Verify listing shows up in Gerenciar
  await page.getByRole('tab', { name: 'Gerenciar' }).click()
  await expect(page.getByText('Toque para gerenciar 1/5')).toBeVisible()
  await expect(page.getByRole('button', { name: /Graveto x10/ })).toBeVisible()

  // Buyer sees abbreviated 1,5k gold in navbar and buys 2 sticks
  await buyerPage.goto('/game/city/market')
  await expect(
    buyerPage
      .getByRole('banner', { name: 'Painel do jogador' })
      .getByText('1,5k'),
  ).toBeVisible()
  await buyerPage.getByRole('tab', { name: 'Materiais' }).click()
  await buyerPage.getByRole('button', { name: /Graveto x10/ }).click()
  const buyDialog = buyerPage.getByRole('dialog', { name: 'Graveto' })
  await buyDialog.getByRole('slider').press('ArrowRight')
  await buyDialog.getByRole('button', { name: 'Comprar' }).click()
  await buyerPage
    .getByRole('dialog', { name: 'Comprar itens?' })
    .getByRole('button', { name: 'Comprar' })
    .click()
  await expect(
    buyerPage.getByRole('dialog', { name: 'Itens obtidos' }),
  ).toBeVisible()

  await buyerContext.close()
})
