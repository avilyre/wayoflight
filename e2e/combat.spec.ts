import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from '@playwright/test'
import type {
  BattleEvent,
  CombatResponse,
} from '../apps/web/src/features/game/combat/combat-api'
import { createPool } from '../apps/api/src/database'
import {
  acknowledgeFixtureAchievements,
  loginFixtureAccount,
} from './account-fixture'

async function fighter(
  page: Page,
  origin: string,
  setup: 'full' | 'healing' | 'chest' | 'default' = 'default',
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
  await acknowledgeFixtureAchievements(page.request, origin)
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
      } else if (setup === 'chest') {
        await pool.query(
          "INSERT INTO character_items (id, character_id, item_id, quantity) VALUES (gen_random_uuid(), $1, 'item_chest_rare', 2)",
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
  return id
}

async function selectGarden(page: Page, enemy: string) {
  const location = page.getByRole('region', { name: 'Jardim', exact: true })
  if (!(await location.isVisible())) {
    await page.getByRole('button', { name: /^Jardim / }).click()
  }
  if (enemy !== 'Slime')
    await location
      .getByRole('button', { name: 'Avançar para Margem do Lago' })
      .click()
  if (enemy === 'Rei Slime')
    await location
      .getByRole('button', { name: 'Avançar para Jardim Profundo' })
      .click()
  await location.getByRole('tab', { name: 'Caçada' }).click()
  await location.getByRole('button', { name: 'Buscar inimigo' }).click()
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
  await expect(page.getByText('Campo Florido', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Batalha contra Slime' }),
  ).toHaveCount(0)
  await selectGarden(page, 'Slime')
  await expect(
    page.getByRole('button', { name: 'Atacar', exact: true }),
  ).toBeEnabled({ timeout: 12_000 })
  await page.reload()
  await expect(page.getByText('Campo Florido', { exact: true })).toBeVisible()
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
  await expect(
    search.getByRole('img', { name: 'Jardim Profundo' }),
  ).toBeVisible()
  await expect(search.locator('.activity-dot')).toHaveCount(3)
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
  const continueHint = rewards.getByRole('button', {
    name: 'Toque para continuar',
  })
  await expect(continueHint).toBeVisible()
  await expect(continueHint.locator('[data-slot="separator"]')).toHaveCount(2)
  await expect(
    rewards.getByRole('button', { name: 'Continuar', exact: true }),
  ).toHaveCount(0)
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport)
    await expect(continueHint).toBeInViewport()
    const hintBounds = (await continueHint.boundingBox())!
    const footerBounds = (await rewards.locator('footer').boundingBox())!
    expect(hintBounds.y).toBeGreaterThan(footerBounds.y + footerBounds.height)
  }
  await page.setViewportSize({ width: 375, height: 812 })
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
  const claim = rewards.getByRole('button', { name: 'Pegar Baú Raro' })
  await expect(claim).toBeEnabled({ timeout: 12_000 })
  await expect(claim).toHaveAttribute('data-variant', 'solid')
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
  await inventory.getByRole('button', { name: 'Conquistas' }).click()
  await inventory
    .getByRole('button', { name: 'Espaço 3: equipar conquista' })
    .click()
  await page
    .getByRole('dialog', { name: 'Conquistas' })
    .getByRole('button', { name: 'Equipar Pedra Fundamental' })
    .click()
  await expect(
    inventory.getByRole('button', { name: 'Espaço 3: Pedra Fundamental' }),
  ).toBeFocused()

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
  await rewards.getByRole('button', { name: 'Toque para continuar' }).click()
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
  const garden = page.getByRole('region', { name: 'Jardim', exact: true })
  await expect(garden.getByRole('tab', { name: 'Caçada' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(
    garden.getByRole('button', { name: 'Buscar inimigo' }),
  ).toBeFocused()
  await expect(page).toHaveURL(previousUrl)
  expect(await page.evaluate(() => history.length)).toBe(previousHistory)
})

test('resyncs the active encounter when the same page reconnects', async ({
  page,
  context,
  baseURL,
}) => {
  await fighter(page, baseURL!)
  await selectGarden(page, 'Slime')
  const battle = page.getByRole('region', { name: 'Batalha contra Slime' })
  const attack = battle.getByRole('button', { name: 'Atacar', exact: true })
  await expect(attack).toBeEnabled({ timeout: 12_000 })
  try {
    await context.setOffline(true)
    await expect(attack).toBeDisabled()
    await expect(battle).toBeVisible()
  } finally {
    await context.setOffline(false)
  }
  await expect(attack).toBeEnabled({ timeout: 12_000 })
  await attack.click()
  await expect(battle).toBeVisible()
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
        skills: [
          {
            id: 'power_strike',
            level: 1,
            cooldown: 2,
            remaining: 0,
            available: true,
          },
        ],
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
    const flee = battle.getByRole('button', { name: /^Fugir/ })
    const strike = battle.getByRole('button', { name: 'Golpe Poderoso' })
    await expect(attack).toBeDisabled()
    await expect(flee).toBeDisabled()
    await expect(strike).toBeDisabled()
    await expect(strike).not.toHaveAttribute('disabled')
    await expect(strike).toHaveAttribute('aria-disabled', 'true')
    await expect(strike).toHaveAttribute('data-skill-available', 'false')
    await expect(strike.getByText('0', { exact: true })).toHaveCount(0)
    const strikeBounds = (await strike.boundingBox())!
    await page.mouse.click(strikeBounds.x + 20, strikeBounds.y + 20)
    const strikeDetail = page.getByRole('dialog', {
      name: 'Golpe Poderoso',
      exact: true,
    })
    await expect(strikeDetail).toHaveCount(0)
    await page.mouse.move(strikeBounds.x + 20, strikeBounds.y + 20)
    await page.mouse.down()
    await expect(strikeDetail).toBeVisible()
    await page.mouse.up()
    await page.keyboard.press('Escape')
    await expect(strikeDetail).toHaveCount(0)
    await strike.focus()
    await page.keyboard.press('Shift+Enter')
    await expect(strikeDetail).toBeVisible()
    await page.keyboard.press('Escape')
    const original = await sprite.elementHandle()
    await sprite.evaluate((image) => image.decode())
    allowEnemyAttack()
    const damage = page.locator('[data-effect="damage"]')
    await holdEffect(damage, 56)
    await expect(attack).toBeEnabled()
    await expect(strike).toBeEnabled()
    await expect(strike).not.toHaveAttribute('aria-disabled', 'true')
    await expect(strike).toHaveAttribute('data-skill-available', 'true')
    await expect(
      battle.locator('[data-target="player"][data-impact="ripple"]'),
    ).toContainText('−1')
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
      const animations = layer
        .getAnimations({ subtree: true })
        .filter((animation) => !(animation instanceof CSSAnimation))
      for (const animation of animations) {
        animation.pause()
        animation.currentTime = 100
      }
      return animations
    })
    expect(
      await impactAnimations.evaluate((animations) => animations.length),
    ).toBe(2)
    const ripple = stage.locator('[data-impact="ripple"]')
    await expect(ripple).toContainText('−1')
    const originalRipple = await ripple.elementHandle()
    await holdEffect(ripple.locator('.combat-impact-ring'), 115)
    allowRepeatedSnapshot()
    await expect(attack).toBeEnabled()
    expect(
      await ripple.evaluate(
        (node, previous) => node === previous,
        originalRipple,
      ),
    ).toBeTruthy()
    await capture(page, 'combat-basic-ripple', true)
    await expect(ripple).toHaveCount(0)
    expect(
      await motion.evaluate(
        (layer, animations) =>
          layer
            .getAnimations({ subtree: true })
            .filter((animation) => !(animation instanceof CSSAnimation))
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
    .getByRole('button', { name: /Poção P/ })
    .click()
  const potion = page.getByRole('dialog', { name: 'Poção P' })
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
    .getByRole('button', { name: /Poção P/ })
    .click()
  await page
    .getByRole('dialog', { name: 'Poção P' })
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
  const garden = page.getByRole('region', { name: 'Jardim', exact: true })
  await expect(
    garden.getByRole('button', { name: 'Buscar inimigo' }),
  ).toBeFocused()
  await expect(page).toHaveURL(url)
})

test('shows defeat when the first sync ends the fight during search', async ({
  page,
  baseURL,
}) => {
  const id = await fighter(page, baseURL!)
  await page.route(
    '**/combat/sync',
    async (route) => {
      const pool = createPool(process.env.E2E_DATABASE_URL)
      try {
        await pool.query('UPDATE characters SET current_hp = 1 WHERE id = $1', [
          id,
        ])
        await pool.query(
          `UPDATE character_combat SET state = state || '{"initiative": {"actor":"enemy","readyAt":0}}'::jsonb WHERE character_id = $1`,
          [id],
        )
      } finally {
        await pool.end()
      }
      const response = await route.fetch()
      expect(response.ok()).toBe(true)
      expect((await response.json()).result).toBe('lost')
      await route.fulfill({ response })
    },
    { times: 1 },
  )
  await selectGarden(page, 'Lobo')
  await expect(
    page.getByRole('dialog', { name: 'Procurando batalha' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Voltar aos arredores' }).click()
  await expect(
    page.getByRole('heading', { name: 'Vila de Oakhaven' }),
  ).toBeVisible()
})

test('recovers the character revision after losing the start response', async ({
  page,
  baseURL,
}) => {
  await fighter(page, baseURL!)
  const battleIds: string[] = []
  await page.route('**/combat/start', async (route) => {
    battleIds.push(route.request().postDataJSON().battleId)
    if (battleIds.length === 1) {
      expect((await route.fetch()).ok()).toBe(true)
      await route.abort()
    } else {
      await route.continue()
    }
  })
  const abort = page.waitForResponse('**/combat/abort')
  await selectGarden(page, 'Slime')
  expect((await abort).ok()).toBe(true)
  await expect.poll(() => battleIds.length).toBe(2)
  expect(battleIds[1]).toBe(battleIds[0])
  const location = page.getByRole('region', { name: 'Jardim', exact: true })
  await expect(location).toBeVisible()
  const start = page.waitForResponse('**/combat/start')
  await expect(async () => {
    await location
      .getByRole('button', { name: 'Buscar inimigo' })
      .click({ timeout: 500 })
    await expect(
      page.getByRole('dialog', { name: 'Procurando batalha' }),
    ).toBeVisible({ timeout: 500 })
  }).toPass()
  expect((await start).ok()).toBe(true)
  expect(battleIds[2]).not.toBe(battleIds[0])
})

async function openRareChest(page: Page) {
  await page.getByRole('button', { name: 'Inventário', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Inventário', exact: true })
    .getByRole('button', { name: /Baú Raro/ })
    .click()
  await page.getByRole('button', { name: 'Abrir', exact: true }).click()
}

test('recovers a chest reward when the committed response is lost', async ({
  page,
  baseURL,
}) => {
  const id = await fighter(page, baseURL!, 'chest')
  const rewardIds: string[] = []
  await page.route('**/inventory/open', async (route) => {
    rewardIds.push(route.request().postDataJSON().rewardId)
    if (rewardIds.length === 1) {
      expect((await route.fetch()).ok()).toBe(true)
      await route.abort()
    } else {
      await route.continue()
    }
  })
  await openRareChest(page)
  const rewards = page.getByRole('dialog', { name: 'Recompensa do baú' })
  await expect(rewards).toBeVisible()
  await expect(
    rewards.getByRole('button', { name: 'Inventário' }),
  ).toHaveAttribute('data-variant', 'outline')
  const hint = rewards.getByRole('button', { name: 'Toque para continuar' })
  await hint.focus()
  await page.keyboard.press('Enter')
  const abandon = page.getByRole('dialog', { name: 'Deixar itens para trás?' })
  await expect(abandon).toBeVisible()
  await abandon.getByRole('button', { name: 'Cancelar' }).click()
  await expect(hint).toBeFocused()
  expect(rewardIds).toEqual([rewardIds[0], rewardIds[0]])
  const pool = createPool(process.env.E2E_DATABASE_URL)
  try {
    expect(
      (
        await pool.query(
          "SELECT quantity FROM character_items WHERE character_id = $1 AND item_id = 'item_chest_rare'",
          [id],
        )
      ).rows,
    ).toEqual([{ quantity: 1 }])
  } finally {
    await pool.end()
  }
})

test('can retry a failed initial reward check', async ({ page, baseURL }) => {
  await page.route('**/me/rewards', (route) => route.abort(), { times: 1 })
  await fighter(page, baseURL!)
  const retry = page.getByRole('button', { name: 'Reconectar ao jogo' })
  await expect(retry).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Toque para continuar' }),
  ).toHaveCount(0)
  const recovered = page.waitForResponse('**/me/rewards')
  await retry.click()
  expect((await recovered).ok()).toBe(true)
  await expect(retry).toHaveCount(0)
  await selectGarden(page, 'Slime')
  await expect(
    page.getByRole('dialog', { name: 'Procurando batalha' }),
  ).toBeVisible()
})

for (const command of ['inventory/open', 'rewards/claim'] as const) {
  test(`returns to login when the session expires during ${command}`, async ({
    page,
    baseURL,
  }) => {
    await fighter(page, baseURL!, 'chest')
    await page.route('**/' + command, (route) =>
      route.fulfill({
        status: 401,
        json: { error: { code: 'AUTH-06' } },
      }),
    )
    await openRareChest(page)
    if (command === 'rewards/claim') {
      await page
        .getByRole('dialog', { name: 'Recompensa do baú' })
        .getByRole('button', { name: /^Pegar / })
        .click()
    }
    await expect(page).toHaveURL(/\/login$/)
  })
}

test('reviews masteries, uses a skill, and unlocks a second skill on victory', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 320, height: 700 })
  const id = await fighter(page, baseURL!)
  await page.getByRole('button', { name: 'Inventário', exact: true }).click()
  const inventory = page.getByRole('dialog', {
    name: 'Inventário',
    exact: true,
  })
  const skills = inventory.getByRole('button', {
    name: 'Habilidades',
    exact: true,
  })
  const masteries = page.getByRole('dialog', { name: 'Maestrias', exact: true })

  await expect(skills).toHaveAttribute('aria-expanded', 'true')
  const emptySlots = inventory.getByRole('button', {
    name: /Espaço de habilidade \d vazio/,
  })
  await expect(emptySlots).toHaveCount(3)
  await expect(emptySlots.locator('img, svg')).toHaveCount(0)
  await emptySlots.first().click()
  await expect(masteries.getByRole('tab', { name: 'Espada' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(emptySlots.first()).toBeFocused()
  await page.keyboard.press('Escape')

  const pool = createPool(process.env.E2E_DATABASE_URL)
  try {
    await pool.query(
      "INSERT INTO character_items (id, character_id, item_id, quantity, equipped_slot) VALUES (gen_random_uuid(), $1, 'weapon_simple_sword', 1, 'weapon')",
      [id],
    )
    await pool.query(
      "INSERT INTO character_masteries (character_id, family, xp) VALUES ($1, 'sword', 13), ($1, 'bow', 55)",
      [id],
    )
  } finally {
    await pool.end()
  }

  await page.reload()
  await page.getByRole('button', { name: 'Inventário', exact: true }).click()
  await expect(skills).toHaveAttribute('aria-expanded', 'true')
  await expect(
    inventory.getByRole('button', { name: 'Maestrias', exact: true }),
  ).toHaveCount(0)
  const openMasteries = inventory.getByRole('button', {
    name: 'Postura Defensiva, bloqueada. Abrir Maestrias',
  })
  await expect(
    openMasteries.locator('img[src$="/defensive_stance.webp"]'),
  ).toBeVisible()
  await expect(openMasteries.locator('img[src$="/padlock.webp"]')).toBeVisible()
  await expect(
    inventory
      .getByRole('button', { name: 'Golpe Poderoso. Abrir Maestrias' })
      .locator('img[src$="/padlock.webp"]'),
  ).toHaveCount(0)
  await inventory.getByRole('button', { name: 'Espada Simples' }).click()
  const weapon = page.getByRole('dialog', { name: 'Espada Simples' })
  await expect(weapon).toBeVisible()
  await expect(
    weapon.getByText(/maestria|habilidades aprendidas/i),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')
  await capture(page, 'mastery-inventory-320')
  await openMasteries.click()
  await expect(masteries.locator('img[src$="/masteries.webp"]')).toBeVisible()
  await expect(masteries.locator('img[src$="/padlock.webp"]')).toHaveCount(2)
  await expect(
    masteries.getByRole('heading', { name: 'Nível de Maestrias' }),
  ).toHaveCount(0)
  await expect(masteries.getByText('Nv. 4')).toBeVisible()
  await expect(masteries.getByText('Requer nível 5')).toBeVisible()
  await capture(page, 'mastery-sword-320')
  const locked = masteries.getByRole('button', { name: /Postura Defensiva/ })
  await locked.press('Enter')
  const lockedDetail = page.getByRole('dialog', { name: 'Postura Defensiva' })
  await expect(
    lockedDetail.getByText('Habilidade', { exact: true }),
  ).toBeVisible()
  await expect(
    lockedDetail.locator('header img[src$="/defensive_stance.webp"]'),
  ).toBeVisible()
  await expect(
    lockedDetail.getByRole('heading', { name: 'Postura Defensiva' }),
  ).toBeInViewport()
  await expect(lockedDetail.locator('header img')).toHaveCSS(
    'border-radius',
    '6px',
  )
  await expect(
    lockedDetail.getByRole('heading', { name: 'Desbloqueio' }),
  ).toBeVisible()
  for (const label of ['Nv. 5', 'Nv. 7']) {
    const level = lockedDetail.getByText(label, { exact: true })
    await expect(level).toHaveCSS('color', 'rgb(203, 177, 147)')
    await expect(level).toHaveCSS('font-weight', '700')
  }
  await expect(
    lockedDetail.getByRole('heading', { name: 'Tempo de recarga' }),
  ).toBeVisible()
  await expect(
    lockedDetail.getByText('3 turnos', { exact: true }),
  ).toBeVisible()
  await expect(
    lockedDetail.getByRole('heading', { name: 'Aprimoramento' }),
  ).toBeVisible()
  await expect(
    lockedDetail.getByText('Nv. 7: A redução sobe para 85%.', { exact: true }),
  ).toHaveCSS('color', 'rgb(184, 155, 123)')
  const benefit = lockedDetail.getByText('75%', { exact: true })
  await expect(benefit).toHaveCSS('color', 'rgb(117, 154, 40)')
  await capture(page, 'mastery-skill-320')
  await page.keyboard.press('Escape')
  await expect(locked).toBeFocused()
  for (const [name, value] of [
    ['Golpe Poderoso', '165%'],
    ['Contra-ataque', '125%'],
  ]) {
    await masteries.getByRole('button', { name: new RegExp(name) }).click()
    const detail = page.getByRole('dialog', { name, exact: true })
    await expect(detail.getByText(value, { exact: true })).toBeVisible()
    await expect(
      detail.getByRole('heading', { name: 'Aprimoramento' }),
    ).toHaveCount(0)
    await page.keyboard.press('Escape')
  }
  for (const width of [375, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 812 })
    await expect(masteries.getByRole('tab', { name: 'Arco' })).toBeInViewport()
    expect(
      await masteries.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true)
    await capture(page, `mastery-sword-${width}`)
    await locked.click()
    await expect(
      lockedDetail.getByRole('heading', { name: 'Postura Defensiva' }),
    ).toBeInViewport()
    await capture(page, `mastery-skill-${width}`)
    await page.keyboard.press('Escape')
    await expect(locked).toBeFocused()
  }
  await page.setViewportSize({ width: 375, height: 812 })
  await masteries.getByRole('tab', { name: 'Arco' }).click()
  await expect(masteries.getByText('Domínio completo')).toBeVisible()
  await capture(page, 'mastery-bow-375')
  const upgraded = masteries.getByRole('button', { name: /Disparo Preciso/ })
  await upgraded.click()
  const upgradedDetail = page.getByRole('dialog', { name: 'Disparo Preciso' })
  await expect(
    upgradedDetail.getByRole('heading', { name: 'Aprimoramento' }),
  ).toHaveCount(0)
  await expect(upgradedDetail.getByText('150%', { exact: true })).toBeVisible()
  await expect(upgradedDetail.getByText('135%', { exact: true })).toHaveCount(0)
  await expect(
    upgradedDetail.getByRole('heading', { name: 'Desbloqueio' }),
  ).toHaveCount(0)
  await capture(page, 'mastery-upgraded-375')
  await upgradedDetail.getByRole('button', { name: 'Voltar' }).click()
  await expect(upgraded).toBeFocused()
  for (const [name, value] of [
    ['Disparo Duplo', '80%'],
    ['Flecha Perfurante', '123%'],
  ]) {
    await masteries.getByRole('button', { name: new RegExp(name) }).click()
    const detail = page.getByRole('dialog', { name, exact: true })
    await expect(detail.getByText(value, { exact: true })).toBeVisible()
    await expect(
      detail.getByRole('heading', { name: 'Aprimoramento' }),
    ).toHaveCount(0)
    await page.keyboard.press('Escape')
  }
  await expect(masteries.getByRole('tab', { name: 'Arco' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(openMasteries).toBeFocused()
  await page.keyboard.press('Escape')

  await selectGarden(page, 'Slime')
  const strike = page.getByRole('button', {
    name: 'Golpe Poderoso',
    exact: true,
  })
  const attack = page.getByRole('button', { name: 'Atacar', exact: true })
  const flee = page.getByRole('button', { name: /^Fugir/ })
  await expect(attack).toBeEnabled({ timeout: 12_000 })
  const battle = page.getByRole('region', { name: 'Batalha contra Slime' })
  const scrollArea = battle.locator('.combat-scroll')
  const stage = battle.locator('.combat-enemy-stage')
  const initiative = battle.getByLabel('Iniciativa')
  const content = battle.locator('.combat-content')
  const navbar = page.getByRole('banner', { name: 'Painel do jogador' })
  const skillsList = battle.getByRole('list', { name: 'Habilidades' })

  await expect(skillsList.getByRole('listitem')).toHaveCount(3)
  await expect(battle.locator('button[data-slot="list-entry"]')).toHaveCount(5)
  await expect(flee).toHaveText(/^Chance: \d+%$/)
  await expect(
    battle.getByRole('progressbar', { name: 'Vida de Slime' }),
  ).toHaveText('')
  await expect(navbar.getByRole('button', { name: 'Inventário' })).toBeEnabled()

  for (const [width, height] of [
    [320, 568],
    [375, 812],
    [390, 844],
    [430, 932],
    [844, 390],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await scrollArea.evaluate((element) => {
      element.scrollTop = 0
    })
    const scene = (await stage.boundingBox())!
    const track = (await initiative.boundingBox())!
    const panel = (await content.boundingBox())!
    const skills = (await skillsList.boundingBox())!
    const attackRow = (await attack.boundingBox())!
    const fleeRow = (await flee.boundingBox())!
    expect(scene).toMatchObject({ x: 0, y: 0, width })
    expect(track.y).toBeGreaterThan(scene.y)
    expect(track.y + track.height).toBeLessThan(scene.y + scene.height)
    expect(panel.y).toBeLessThan(scene.y + scene.height)
    expect(attackRow.y).toBeGreaterThan(skills.y + skills.height)
    expect(fleeRow.y).toBe(attackRow.y)
    expect(fleeRow.width).toBeCloseTo(attackRow.width)
    expect(
      await battle.evaluate((element) => element.scrollWidth),
    ).toBeLessThanOrEqual(width)
    await expect(navbar).toBeInViewport()
    const visibleArea = (await scrollArea.boundingBox())!
    expect(visibleArea.y + visibleArea.height).toBeLessThanOrEqual(
      (await navbar.boundingBox())!.y,
    )
    await capture(page, `combat-alternative-${width}x${height}`)
    if (height < 600) {
      await scrollArea.evaluate((element) => {
        element.scrollTop = element.scrollHeight
      })
      expect((await flee.boundingBox())!.y + fleeRow.height).toBeLessThan(
        (await navbar.boundingBox())!.y,
      )
    }
  }
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(
    page.getByRole('button', { name: /Consultar habilidades|^Itens$/ }),
  ).toHaveCount(0)
  const lockedSkill = page.getByRole('button', {
    name: 'Postura Defensiva · Bloqueada',
  })
  await expect(lockedSkill).toBeVisible()
  await lockedSkill.click()
  await expect(attack).toBeEnabled()
  const lockedBounds = (await lockedSkill.boundingBox())!
  const touch = await page.context().newCDPSession(page)
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true })
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: lockedBounds.x + 20, y: lockedBounds.y + 20 }],
  })
  await expect(lockedDetail).toBeVisible()
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  })
  await touch.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await touch.detach()
  await expect(
    lockedDetail.getByRole('heading', { name: 'Desbloqueio' }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(lockedSkill).toBeFocused()

  const bounds = (await strike.boundingBox())!
  await page.mouse.move(bounds.x + 20, bounds.y + 20)
  await page.mouse.down()
  await page.mouse.move(bounds.x + 35, bounds.y + 20)
  await page.mouse.up()
  await expect(strike).toHaveAttribute('data-skill-available', 'true')

  await page.mouse.move(bounds.x + 20, bounds.y + 20)
  await page.mouse.down()
  const strikeDetail = page.getByRole('dialog', {
    name: 'Golpe Poderoso',
    exact: true,
  })
  await expect(strikeDetail).toBeVisible()
  await page.mouse.up()
  await page.keyboard.press('Escape')
  await expect(strike).toHaveAttribute('data-skill-available', 'true')
  await capture(page, 'mastery-ready-375')
  await strike.click()
  const coolingDown = page.getByRole('button', {
    name: 'Golpe Poderoso · Recarga de 2 turnos',
  })
  await expect(coolingDown).toHaveAttribute('data-skill-available', 'false')
  await expect(coolingDown.getByText('2', { exact: true })).toBeVisible()
  await expect(coolingDown).toBeEnabled()
  await coolingDown.press('Shift+Enter')
  await expect(strikeDetail).toBeVisible()
  await page.keyboard.press('Escape')
  await capture(page, 'mastery-cooldown-375')
  await attack.click()
  const oneTurnLeft = page.getByRole('button', {
    name: 'Golpe Poderoso · Recarga de 1 turno',
  })
  await expect(oneTurnLeft).toHaveAttribute('data-skill-available', 'false')
  await expect(oneTurnLeft.getByText('1', { exact: true })).toBeVisible()
  await attack.click()
  const rewards = page.getByRole('dialog', { name: 'Recompensas', exact: true })
  await expect(rewards.getByText('Nv. 5 Maestria com Espada')).toBeVisible()
  await expect(
    rewards.getByRole('progressbar', { name: 'Experiência de maestria' }),
  ).toBeVisible()
  await expect(rewards.getByText('Postura Defensiva')).toHaveCount(0)
  const hasPending = await rewards
    .getByRole('button', { name: /^Pegar / })
    .count()
  await rewards.getByRole('button', { name: 'Toque para continuar' }).click()
  if (hasPending) {
    await page
      .getByRole('dialog', { name: 'Deixar itens para trás?' })
      .getByRole('button', { name: 'Continuar' })
      .click()
  }
  const unlocked = page.getByRole('dialog', { name: 'Nova habilidade' })
  await expect(unlocked.getByText('Postura Defensiva')).toBeVisible()
  await expect(unlocked.getByText('Recarga de 3 turnos')).toBeVisible()
  await capture(page, 'mastery-unlock-375')
  await page.keyboard.press('Escape')
  await expect(unlocked).toHaveCount(0)
})

test('shows distinct initiative glows for prepared and strengthened attacks', async ({
  page,
  baseURL,
}) => {
  await fighter(page, baseURL!)
  let response: CombatResponse
  await page.route('**/combat/start', async (route) => {
    response = await (await route.fetch()).json()
    response.battle = {
      ...response.battle!,
      phase: 'fighting',
      canAct: true,
      nextInMs: 60_000,
    }
    await route.fulfill({ json: response })
  })

  const states = [
    { protection: 'defensive_stance', strengthened: true },
    { strengthened: true },
    { protection: 'counterattack', strengthened: true },
    {},
  ] as const
  let turn = 0
  await page.route('**/combat/action', async (route) => {
    response.battle = {
      ...response.battle!,
      revision: turn + 1,
      mastery: { family: 'sword', level: 10, ...states[turn++] },
    }
    await route.fulfill({ json: response })
  })

  await selectGarden(page, 'Slime')
  const attack = page.getByRole('button', { name: 'Atacar', exact: true })
  const glow = page.locator('[data-combat-effect]')
  for (const [effect, color] of [
    ['defense', 'rgb(96, 165, 250)'],
    ['strengthened', 'rgb(251, 146, 60)'],
    ['counterattack', 'rgb(250, 204, 21)'],
  ]) {
    await attack.click()
    await expect(glow).toHaveAttribute('data-combat-effect', effect)
    await expect(glow).toHaveCSS(
      'box-shadow',
      new RegExp(color.replace(/[()]/g, '\\$&')),
    )
    await capture(page, `initiative-${effect}-375`)
  }
  await attack.click()
  await expect(glow).toHaveCount(0)
})

test('shows skill and creature impacts at their targets and honors reduced motion', async ({
  page,
  baseURL,
}) => {
  await fighter(page, baseURL!)
  let response: CombatResponse
  await page.route('**/combat/start', async (route) => {
    response = await (await route.fetch()).json()
    response.battle = {
      ...response.battle!,
      phase: 'fighting',
      canAct: true,
      nextInMs: 60_000,
    }
    await route.fulfill({ json: response })
  })

  const events: BattleEvent[] = [
    { kind: 'attack', amount: 3 },
    { kind: 'skill', skillId: 'power_strike', hits: [7.5], amount: 7.5 },
    { kind: 'skill', skillId: 'defensive_stance', hits: [] },
    { kind: 'hit', protection: 'defensive_stance', amount: 2 },
    { kind: 'attack', strengthened: true, amount: 4 },
    { kind: 'skill', skillId: 'double_shot', hits: [4, 1], amount: 5 },
    {
      kind: 'hit',
      skillId: 'counterattack',
      protection: 'counterattack',
      amount: 2,
      hits: [3],
    },
    { kind: 'skill', skillId: 'precise_shot', hits: [5], amount: 5 },
  ]
  let turn = 0
  await page.route('**/combat/action', async (route) => {
    const event = events[turn++]
    response.battle = {
      ...response.battle!,
      revision: turn,
      event,
    }
    await route.fulfill({ json: response })
  })

  await selectGarden(page, 'Slime')
  const battle = page.getByRole('region', { name: 'Batalha contra Slime' })
  const attack = battle.getByRole('button', { name: 'Atacar', exact: true })
  const scene = battle.locator('.combat-enemy-stage')
  const navbar = page.getByRole('banner', { name: 'Painel do jogador' })
  const received = battle.locator('[data-target="player"]')

  const enemyDamageColor = 'rgb(235, 214, 188)'
  const playerDamageColor = 'rgb(248, 113, 113)'
  await attack.click()
  await expect(scene.locator('.combat-impact-number')).toHaveCSS(
    'color',
    enemyDamageColor,
  )

  await attack.click()
  const powerful = scene.locator('[data-impact="heavy-slash"]')
  await expect(powerful).toHaveText('−7,5')
  await expect(battle.getByRole('status')).toHaveText('Dano causado: 7,5')
  await holdEffect(powerful.locator('.combat-impact-accent'), 90)
  await capture(page, 'combat-power-strike', true)

  await attack.click()
  const preparation = battle
    .getByLabel('Iniciativa')
    .locator('[data-impact="shield"]')
  await expect(preparation).toHaveCount(1)
  await expect(preparation.locator('.combat-impact-ring')).toHaveCount(0)
  await expect(preparation).toHaveCSS('--impact-color', '#60a5fa')
  await capture(page, 'combat-defensive-preparation', true)

  await attack.click()
  const defended = received.and(page.locator('[data-impact="ripple"]'))
  await expect(page.locator('[data-effect="damage"]')).toHaveCount(1)
  await expect(defended).toHaveText('−2')
  await expect(navbar.locator('[data-impact]')).toHaveCount(0)
  await expect(defended).toHaveCSS('position', 'fixed')
  await expect(defended.locator('.combat-impact-ring')).toHaveCSS(
    'border-top-color',
    playerDamageColor,
  )
  const viewport = page.viewportSize()!
  const impactBounds = (await defended.boundingBox())!
  expect(impactBounds.x + impactBounds.width / 2).toBeCloseTo(
    viewport.width / 2,
  )
  expect(impactBounds.y + impactBounds.height / 2).toBeCloseTo(
    viewport.height / 2,
  )
  const damageNumber = defended.locator('.combat-impact-number')
  await expect(damageNumber).toHaveCSS('font-size', '32px')
  await expect(damageNumber).toHaveCSS('color', playerDamageColor)
  await expect(defended.locator('.combat-impact-accent')).toHaveCSS(
    'background-image',
    'radial-gradient(rgb(248, 113, 113), rgba(0, 0, 0, 0) 65%)',
  )
  await holdEffect(defended.locator('.combat-impact-ring'), 200)
  await holdEffect(damageNumber, 140)
  await capture(page, 'combat-centered-player-damage', true)

  await attack.click()
  const strengthened = scene.locator('[data-impact="double-ring"]')
  await expect(strengthened).toHaveText('−4')
  await expect(strengthened.locator('.combat-impact-number')).toHaveCSS(
    'color',
    enemyDamageColor,
  )
  await expect(strengthened.locator('.combat-impact-ring')).toHaveCSS(
    'border-top-color',
    enemyDamageColor,
  )

  await attack.click()
  const arrows = scene.locator('[data-impact="point"]')
  await expect(arrows).toHaveText(['−4', '−1'])
  await expect(arrows.nth(1).locator('.combat-impact-ring')).toHaveCSS(
    'animation-delay',
    '0.16s',
  )
  await holdEffect(arrows.nth(0).locator('.combat-impact-ring'), 260)
  await holdEffect(arrows.nth(1).locator('.combat-impact-ring'), 260)
  await capture(page, 'combat-double-shot', true)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await attack.click()
  const creatureHit = received.and(page.locator('[data-impact="ripple"]'))
  await expect(creatureHit).toHaveText('−2')
  await expect(creatureHit.locator('.combat-impact-ring')).toHaveCSS(
    'border-radius',
    '50%',
  )
  const counter = scene.locator('[data-impact="slash"]')
  await expect(counter).toHaveText('−3')
  await expect(counter.locator('.combat-impact-number')).toHaveCSS(
    'color',
    enemyDamageColor,
  )
  await expect(counter.locator('.combat-impact-ring')).toHaveCSS(
    'animation-name',
    'combat-impact-fade',
  )
  await expect(counter.locator('.combat-impact-accent')).not.toHaveCSS(
    'transform',
    'none',
  )
  await expect(counter).toHaveCount(0)

  await attack.click()
  const focus = scene.locator('[data-impact="focus"]')
  await expect(focus).toHaveText('−5')
  await expect(focus.locator('.combat-impact-ring')).toHaveCSS(
    'animation-name',
    'combat-impact-fade',
  )
  await expect(focus).toHaveCount(0)
})

test('shows terminal victory and defeat impacts and settles immediately under reduced motion', async ({
  page,
  baseURL,
}) => {
  await fighter(page, baseURL!)
  await page.emulateMedia({ reducedMotion: 'reduce' })

  let startResponse: CombatResponse | undefined
  await page.route('**/combat/start', async (route) => {
    if (!startResponse) {
      startResponse = await (await route.fetch()).json()
      startResponse!.battle = {
        ...startResponse!.battle!,
        phase: 'fighting',
        canAct: true,
        nextInMs: 60_000,
      }
      await route.fulfill({ json: startResponse })
      return
    }
    const { battleId } = route.request().postDataJSON() as { battleId: string }
    await route.fulfill({
      json: {
        ...startResponse,
        battle: {
          ...startResponse.battle!,
          id: battleId,
          revision: 0,
          event: undefined,
        },
      },
    })
  })

  await page.route('**/combat/action', async (route) => {
    await route.fulfill({
      json: {
        result: 'lost',
        event: { kind: 'hit', amount: 12 },
        character: { ...startResponse!.character, currentHp: 50 },
      },
    })
  })

  await selectGarden(page, 'Slime')
  const battle = page.getByRole('region', { name: 'Batalha contra Slime' })
  await battle.getByRole('button', { name: 'Atacar', exact: true }).click()
  await expect(battle.locator('[data-target="player"]')).toContainText('−12')
  const backButton = battle.getByRole('button', {
    name: 'Voltar aos arredores',
  })
  await expect(backButton).toBeVisible()
  await backButton.click()

  // The mocked loss leaves the server position in the garden. Wait for
  // exploration to restore it before starting the second encounter.
  await expect(
    page.getByRole('region', { name: 'Jardim', exact: true }),
  ).toBeVisible()

  await page.unroute('**/combat/action')
  await page.route('**/combat/action', async (route) => {
    await route.fulfill({
      json: {
        result: 'won',
        event: { kind: 'attack', amount: 25 },
        reward: {
          id: '00000000-0000-4000-8000-000000000099',
          source: 'combat',
          gold: 2,
          experience: 4,
          items: [],
        },
        character: startResponse!.character,
      },
    })
  })

  await selectGarden(page, 'Slime')
  await battle.getByRole('button', { name: 'Atacar', exact: true }).click()
  const stage = battle.locator('.combat-enemy-stage')
  await expect(
    stage.locator('.combat-enemy-breathing [data-target="enemy"]'),
  ).toHaveCount(0)
  await expect(stage.locator('[data-target="enemy"]')).toContainText('−25')
  await expect(
    page.getByRole('dialog', { name: 'Recompensas', exact: true }),
  ).toBeVisible()
})
