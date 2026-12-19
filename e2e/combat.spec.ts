import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from '@playwright/test'
import type { CombatResponse } from '../apps/web/src/features/game/combat/combat-api'
import { createPool } from '../apps/api/src/database'
import { loginFixtureAccount } from './account-fixture'

async function fighter(
  page: Page,
  origin: string,
  setup: 'full' | 'healing' | 'default' = 'default',
) {
  // The combat review resizes the browser, while the fullscreen suite tests native entry.
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
  })
  const suffix = await loginFixtureAccount(page.request, origin)
  const name =
    'Combat' +
    suffix.replace(/\d/g, (digit) => String.fromCharCode(97 + Number(digit)))
  const created = await page.request.post('/api/characters', {
    headers: { origin },
    data: { name, modelId: 'male-01', replaceCharacterId: null },
  })
  expect(created.status()).toBe(201)
  const id = (await created.json()).character.id
  if (setup !== 'default') {
    const pool = createPool(process.env.E2E_DATABASE_URL)
    try {
      if (setup === 'healing') {
        await pool.query(
          'UPDATE characters SET current_hp = 50 WHERE id = $1',
          [id],
        )
        await pool.query(
          "INSERT INTO character_items (id, character_id, item_id, quantity) VALUES (gen_random_uuid(), $1, 'cons_health_potion', 2)",
          [id],
        )
      } else {
        await pool.query(
          'UPDATE characters SET strength = 2000, experience = 19 WHERE id = $1',
          [id],
        )
        await pool.query(
          `INSERT INTO character_items (id, character_id, item_id, quantity)
        SELECT gen_random_uuid(), $1, 'weapon_simple_sword', 1 FROM generate_series(1, 10)`,
          [id],
        )
      }
    } finally {
      await pool.end()
    }
  }
  await page.goto('/game/entrance')
}

async function selectGarden(page: Page, enemy: string) {
  await page.getByRole('button', { name: /^Jardim / }).click()
  const location = page.getByRole('dialog', { name: 'Jardim', exact: true })
  await location.getByRole('tab', { name: 'Invasão' }).click()
  await location
    .getByRole('button', { name: new RegExp('^' + enemy + ' ') })
    .click()
}

async function capture(page: Page, name: string, animated = false) {
  if (!process.env.COMBAT_SCREENSHOTS) return
  await mkdir(process.env.COMBAT_SCREENSHOTS, { recursive: true })
  await page.screenshot({
    path: resolve(process.env.COMBAT_SCREENSHOTS, name + '.png'),
    animations: animated ? 'allow' : 'disabled',
    scale: 'css',
  })
}

async function holdEffect(effect: Locator, time: number) {
  await effect.evaluate((element, currentTime) => {
    const animation = element.getAnimations()[0]
    animation.pause()
    animation.currentTime = currentTime
  }, time)
}

test('discards the search and active combat after a page reload', async ({
  page,
  baseURL,
}) => {
  await fighter(page, baseURL!)
  await selectGarden(page, 'Slime')
  await expect(
    page.getByRole('dialog', { name: 'Procurando batalha' }),
  ).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Vila de Oakhaven' }),
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Batalha contra Slime' }),
  ).toHaveCount(0)
  await selectGarden(page, 'Slime')
  await expect(
    page.getByRole('button', { name: 'Atacar', exact: true }),
  ).toBeEnabled({ timeout: 12_000 })
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Vila de Oakhaven' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Atacar', exact: true }),
  ).toHaveCount(0)
})

test('claims a boss drop after clearing space without closing rewards', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(60_000)
  await fighter(page, baseURL!, 'full')
  await selectGarden(page, 'Rei Slime')
  const search = page.getByRole('dialog', { name: 'Procurando batalha' })
  await expect(search.getByRole('img', { name: 'Jardim' })).toBeVisible()
  await expect(search.locator('.combat-search-dot')).toHaveCount(3)
  await capture(page, 'busca-mobile')
  const attack = page.getByRole('button', { name: 'Atacar', exact: true })
  await expect(attack).toBeEnabled({ timeout: 12_000 })
  await capture(page, 'combate-mobile')
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [430, 932],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height })
    const battle = page.getByRole('region', {
      name: 'Batalha contra Rei Slime',
    })
    await expect(battle).toBeVisible()
    expect(
      await battle.evaluate((element) => element.scrollWidth),
    ).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await capture(page, 'combate-desktop')
  await page.setViewportSize({ width: 375, height: 812 })
  await attack.click()

  const rewards = page.getByRole('dialog', { name: 'Recompensas', exact: true })
  await expect(
    rewards.locator('ul + [data-slot="separator"] + footer'),
  ).toBeVisible()
  const inventoryButton = rewards.getByRole('button', {
    name: 'Inventário',
    exact: true,
  })
  await expect(inventoryButton).toHaveAttribute('data-variant', 'outline')
  await expect(inventoryButton.locator('img')).toHaveAttribute(
    'src',
    /backpack/,
  )
  await expect(rewards.getByText(/^Experiência ×/)).toBeVisible()
  await expect(rewards.getByText(/^Ouro ×/)).toBeVisible()
  const claim = rewards.getByRole('button', { name: 'Pegar Baú da Masmorra' })
  await expect(claim).toBeEnabled({ timeout: 12_000 })
  await capture(page, 'recompensas-mobile')
  await claim.click()
  await expect(page.getByText('A mochila está cheia.')).toBeVisible()
  await expect(page.getByText('INV-08', { exact: true })).toBeVisible()
  await capture(page, 'mochila-cheia-mobile')

  await rewards.getByRole('button', { name: 'Inventário', exact: true }).click()
  const inventory = page.getByRole('dialog', {
    name: 'Inventário',
    exact: true,
  })
  await expect(inventory).toBeVisible()
  await capture(page, 'inventario-sobre-recompensas')
  await inventory
    .getByRole('button', { name: /Espada Simples/ })
    .first()
    .click()
  const detail = page.getByRole('dialog', {
    name: 'Espada Simples',
    exact: true,
  })
  await detail.getByRole('button', { name: 'Descartar', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Descartar item?' })
    .getByRole('button', { name: 'Descartar', exact: true })
    .click()
  await expect(detail).toBeHidden()
  await inventory.getByRole('button', { name: 'Voltar' }).click()
  await expect(
    rewards.getByRole('button', { name: 'Inventário', exact: true }),
  ).toBeFocused()
  const [claimed] = await Promise.all([
    page.waitForResponse('**/api/characters/me/rewards/claim'),
    claim.click(),
  ])
  expect(claimed.status()).toBe(200)
  await expect(claim).toBeDisabled()
  await expect(
    rewards.getByRole('button', { name: 'Inventário', exact: true }),
  ).toBeEnabled()
  const hasPending = await rewards
    .getByRole('button', { name: /^Pegar / })
    .evaluateAll((buttons) =>
      buttons.some((button) => !(button as HTMLButtonElement).disabled),
    )
  await rewards.getByRole('button', { name: 'Continuar' }).click()
  const abandon = page.getByRole('dialog', { name: 'Deixar itens para trás?' })
  if (hasPending)
    await abandon.getByRole('button', { name: 'Continuar' }).click()
  const level = page.getByRole('dialog', { name: /Nível/i })
  await expect(level).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('button', { name: 'Batalhar novamente' }),
  ).toBeVisible()
  const previousUrl = page.url()
  const previousHistory = await page.evaluate(() => history.length)
  await page
    .getByRole('region', { name: 'Batalha contra Rei Slime' })
    .getByRole('button', { name: 'Continuar' })
    .click()
  const garden = page.getByRole('dialog', { name: 'Jardim', exact: true })
  await expect(garden.getByRole('tab', { name: 'Invasão' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(
    garden.getByRole('button', { name: /^Rei Slime / }),
  ).toBeFocused()
  await expect(page).toHaveURL(previousUrl)
  expect(await page.evaluate(() => history.length)).toBe(previousHistory)
})

test('restores the encounter origin when the connection drops', async ({
  page,
  context,
  baseURL,
}) => {
  await fighter(page, baseURL!)
  await selectGarden(page, 'Slime')
  await expect(
    page.getByRole('region', { name: 'Batalha contra Slime' }),
  ).toBeVisible()
  try {
    await context.setOffline(true)
    await expect(
      page.getByRole('dialog', { name: 'Jardim', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'Batalha contra Slime' }),
    ).toHaveCount(0)
    await expect(page).toHaveURL(/\/game\/entrance$/)
  } finally {
    const reconciled = page.waitForResponse('**/api/characters/me/rewards')
    await context.setOffline(false)
    await reconciled
  }
  await page
    .getByRole('dialog', { name: 'Jardim', exact: true })
    .getByRole('button', { name: /^Slime / })
    .click()
  await expect(
    page.getByRole('dialog', { name: 'Procurando batalha' }),
  ).toBeVisible()
})

test.describe('mobile combat animation', () => {
  const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent } =
    devices['Pixel 7']
  test.use({ viewport, deviceScaleFactor, isMobile, hasTouch, userAgent })

  test('keeps one Slime sprite when the player counters an enemy attack', async ({
    page,
    baseURL,
  }, testInfo) => {
    await fighter(page, baseURL!)
    let response: CombatResponse
    let allowEnemyAttack!: () => void
    const enemyTurn = new Promise<void>((resolve) => {
      allowEnemyAttack = resolve
    })
    let allowRepeatedSnapshot!: () => void
    const repeatedSnapshot = new Promise<void>((resolve) => {
      allowRepeatedSnapshot = resolve
    })
    await page.route('**/combat/start', async (route) => {
      const started = await route.fetch()
      response = (await started.json()) as CombatResponse
      const battle = response.battle!
      const now = battle.initiative.readyAt
      response.battle = {
        ...battle,
        phase: 'fighting',
        canAct: false,
        nextInMs: 0,
        now,
        initiative: { ...battle.initiative, actor: 'enemy' },
      }
      await route.fulfill({ response: started, json: response })
    })
    await page.route('**/combat/sync', async (route) => {
      await enemyTurn
      const battle = response.battle!
      if (battle.revision === 0) {
        response.battle = {
          ...battle,
          revision: 1,
          initiative: { ...battle.initiative, actor: 'player' },
          canAct: true,
          nextInMs: 10_000,
          event: { kind: 'hit', amount: 1 },
        }
      }
      if (battle.revision === 2) {
        await repeatedSnapshot
        response.battle = { ...battle, canAct: true, nextInMs: 10_000 }
      }
      await route.fulfill({ json: response })
    })
    await page.route('**/combat/action', async (route) => {
      const battle = response.battle!
      response.battle = {
        ...battle,
        hp: battle.hp - 1,
        revision: 2,
        canAct: false,
        nextInMs: 20,
        event: { kind: 'attack', amount: 1 },
      }
      await route.fulfill({ json: response })
    })

    await selectGarden(page, 'Slime')
    const battle = page.getByRole('region', { name: 'Batalha contra Slime' })
    const sprite = battle.locator('.combat-enemy')
    const attack = battle.getByRole('button', { name: 'Atacar', exact: true })
    await expect(attack).toBeDisabled()
    const original = await sprite.elementHandle()
    await sprite.evaluate((image) => image.decode())
    allowEnemyAttack()
    const damage = page.locator('[data-effect="damage"]')
    await holdEffect(damage, 56)
    await expect(attack).toBeEnabled()
    await expect(sprite).toHaveCount(1)
    expect(
      await sprite.evaluate((node, previous) => node === previous, original),
    ).toBeTruthy()

    const stage = battle.locator('.combat-enemy-stage')
    const motion = stage.locator('.combat-enemy-breathing')
    await expect(motion).toHaveAttribute('data-moving', 'attack')
    await motion.evaluate((layer) => {
      const attackAnimation = layer.getAnimations({ subtree: true })[0]
      attackAnimation.pause()
      attackAnimation.currentTime = 300
    })
    await capture(page, 'efeito-dano-mobile', true)
    await damage.evaluate((element) => element.getAnimations()[0].finish())
    await expect(damage).toHaveCount(0)
    await testInfo.attach('slime-attack', {
      body: await stage.screenshot(),
      contentType: 'image/png',
    })
    await attack.click()
    await expect(attack).toBeDisabled()
    await expect(motion).toHaveAttribute('data-moving', 'hit')
    await expect(sprite).toHaveCount(1)
    expect(
      await sprite.evaluate((node, previous) => node === previous, original),
    ).toBeTruthy()
    const impactAnimations = await motion.evaluateHandle((layer) => {
      const animations = layer.getAnimations({ subtree: true })
      for (const animation of animations) {
        animation.pause()
        animation.currentTime = 100
      }
      return animations
    })
    expect(
      await impactAnimations.evaluate((animations) => animations.length),
    ).toBe(2)
    allowRepeatedSnapshot()
    await expect(attack).toBeEnabled()
    expect(
      await motion.evaluate(
        (layer, animations) =>
          layer
            .getAnimations({ subtree: true })
            .every((animation, index) => animation === animations[index]),
        impactAnimations,
      ),
    ).toBeTruthy()
    await testInfo.attach('slime-impact', {
      body: await stage.screenshot(),
      contentType: 'image/png',
    })
    await expect(
      battle.getByRole('progressbar', { name: 'Vida de Slime' }),
    ).toHaveAttribute('aria-valuenow', String(response.battle!.hp))
    await expect(
      battle.getByText(/causou|Você venceu|Sua vez|Aguardando iniciativa/),
    ).toHaveCount(0)
    await motion.evaluate((layer) => {
      for (const animation of layer.getAnimations({ subtree: true }))
        animation.finish()
    })
    await expect(motion).not.toHaveAttribute('data-moving')
    await expect
      .poll(() =>
        motion.evaluate((layer) => getComputedStyle(layer).animationName),
      )
      .toBe('combat-idle')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect
      .poll(() =>
        motion.evaluate((layer) => getComputedStyle(layer).animationName),
      )
      .toBe('none')
  })
})

test('plays the healing wave over the inventory after consuming a potion', async ({
  page,
  baseURL,
}) => {
  await fighter(page, baseURL!, 'healing')
  await page.getByRole('button', { name: 'Inventário', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Inventário' })
    .getByRole('button', { name: /Poção de Vida/ })
    .click()
  const potion = page.getByRole('dialog', { name: 'Poção de Vida' })
  await potion.getByRole('button', { name: 'Consumir' }).click()
  await page
    .getByRole('dialog', { name: 'Consumir item?' })
    .getByRole('button', { name: 'Consumir' })
    .click()
  const healing = potion.locator('[data-effect="heal"]')
  await expect(healing).toBeVisible()
  await holdEffect(healing, 550)
  await capture(page, 'efeito-cura-mobile', true)
  await healing.evaluate((element) => element.getAnimations()[0].finish())
  await expect(healing).toHaveCount(0)
})

test('heals during combat and dismisses a successful escape over the origin', async ({
  page,
  baseURL,
}) => {
  await fighter(page, baseURL!, 'healing')
  let response: CombatResponse
  await page.route('**/combat/start', async (route) => {
    const started = await route.fetch()
    response = (await started.json()) as CombatResponse
    response.battle = {
      ...response.battle!,
      phase: 'fighting',
      canAct: true,
      nextInMs: 60_000,
    }
    await route.fulfill({ json: response })
  })
  await page.route('**/combat/action', async (route) => {
    const { action } = route.request().postDataJSON()
    if (action === 'flee') {
      await route.fulfill({
        json: { character: response.character, result: 'fled' },
      })
      return
    }
    expect(action).toBe('use')
    response = {
      character: { ...response.character, currentHp: 65 },
      battle: {
        ...response.battle!,
        revision: 1,
        event: { kind: 'consume', amount: 15 },
      },
    }
    await route.fulfill({ json: response })
  })

  const url = page.url()
  await selectGarden(page, 'Slime')
  const battle = page.getByRole('region', { name: 'Batalha contra Slime' })
  await battle.getByRole('button', { name: 'Atacar' }).waitFor()
  await page.getByRole('button', { name: 'Inventário', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Inventário' })
    .getByRole('button', { name: /Poção de Vida/ })
    .click()
  await page
    .getByRole('dialog', { name: 'Poção de Vida' })
    .getByRole('button', { name: 'Consumir' })
    .click()
  await page
    .getByRole('dialog', { name: 'Consumir item?' })
    .getByRole('button', { name: 'Consumir' })
    .click()
  const heal = page.locator('[data-effect="heal"]')
  await expect(heal).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Inventário' })).toHaveCount(0)
  await expect(
    page.getByRole('progressbar', { name: 'Vida', exact: true }),
  ).toHaveAttribute('aria-valuenow', '65')
  await battle.getByRole('button', { name: /^Fugir/ }).click()
  await expect(battle).toHaveCount(0)
  const garden = page.getByRole('dialog', { name: 'Jardim', exact: true })
  await expect(garden.getByRole('button', { name: /^Slime / })).toBeFocused()
  await expect(page).toHaveURL(url)
})
