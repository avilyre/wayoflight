import {
  masteryVictory,
  masteryLevel,
  presentMastery,
  skills,
  type SkillId,
  type Family,
} from '../masteries/mastery-catalog.js'
import { weaponMastery } from '../items/item-catalog.js'
import {
  advanceCooldowns,
  canUseSkill,
  enemyStrike,
  playerAttack,
  retaliate,
  setCooldown,
  skillCooldown,
} from './combat-skills.js'
import { randomInt, randomUUID } from 'node:crypto'
import type { Pool, PoolClient } from 'pg'
import {
  characterTransaction,
  type StoredCharacter,
} from '../characters/character-transaction.js'
import {
  presentCharacter,
  updateCharacterInventory,
} from '../characters/character-store.js'
import {
  grantExperience,
  remainingExperience,
} from '../characters/character-progression.js'
import { enemies } from '../enemies/enemy-catalog.js'
import { outdoorLocations } from '../locations/location-catalog.js'
import {
  effectiveAttributes,
  InventoryError,
} from '../inventory/inventory-engine.js'
import { resolveInventory } from '../inventory/inventory-resolution.js'
import { persistEntries } from '../inventory/inventory-store.js'
import { rollVictory } from '../rewards/reward-roll.js'
import {
  readRewards,
  rewardItem,
  saveRewards,
  type RewardBundle,
} from '../rewards/reward-store.js'
import {
  activeCombat,
  removeCombat,
  saveCombat,
  type Battle,
  type SkillState,
} from './combat-store.js'
import {
  afterTurn,
  damage,
  fleeChance,
  remainingHp,
  schedule,
} from './combat-engine.js'

export const combatErrors = {
  'COM-01': 400,
  'COM-02': 404,
  'COM-03': 409,
  'COM-04': 409,
  'COM-05': 409,
  'COM-06': 500,
  'COM-07': 403,
  'COM-09': 409,
} as const

export class CombatError extends Error {
  constructor(readonly code: keyof typeof combatErrors) {
    super(code)
  }
}

export type CombatCommand =
  | { kind: 'enter'; pageId: string }
  | { kind: 'mastery-seen'; family: Family; level: number; characterId: string }
  | {
      kind: 'action'
      pageId: string
      battleId: string
      revision: number
      action: 'skill'
      skillId: string
    }
  | {
      kind: 'start'
      pageId: string
      characterId: string
      revision: number
      locationId: string
      enemyId: string
      battleId: string
    }
  | { kind: 'abort'; pageId: string; battleId: string }
  | { kind: 'sync'; pageId: string; battleId: string }
  | {
      kind: 'action'
      pageId: string
      battleId: string
      revision: number
      action: 'attack' | 'flee'
    }
  | {
      kind: 'action'
      pageId: string
      battleId: string
      revision: number
      action: 'use'
      entryId: string
      quantity: number
    }

function initialSkills(row: StoredCharacter): SkillState {
  const weapon = row.entries.find((entry) => entry.equippedSlot === 'weapon')
  const family = weaponMastery(weapon?.itemId) ?? null
  return {
    family,
    level: family ? masteryLevel(row.masteryRecords?.[family]?.xp ?? 0) : 1,
    cooldowns: {},
  }
}

function snapshot(battle: Battle, row: StoredCharacter, now: number) {
  const { name, image, stats } = enemies[battle.enemyId]
  const { initiative, searchUntil } = battle
  return {
    ...battle,
    enemy: { name, image, ...stats },
    skills: battle.mastery?.family
      ? presentMastery(battle.mastery.family).skills.map((skill) => ({
          ...skill,
          remaining: skillCooldown(battle.mastery!, skill.id),
          available: canUseSkill(battle.mastery!, skill.id),
        }))
      : [],
    chance: fleeChance(
      effectiveAttributes(row, row.entries).speed,
      stats.speed,
    ),
    phase: now < searchUntil ? 'searching' : 'fighting',
    canAct: initiative.actor === 'player' && now >= initiative.readyAt,
    nextInMs: Math.max(
      0,
      Math.ceil(
        now < searchUntil
          ? searchUntil - now
          : initiative.actor === 'enemy'
            ? initiative.readyAt + 450 - now
            : now < initiative.readyAt
              ? initiative.readyAt - now
              : 10_000,
      ),
    ),
    now,
  }
}

async function startBattle(
  client: PoolClient,
  row: StoredCharacter,
  command: Extract<CombatCommand, { kind: 'start' }>,
  now: number,
) {
  if (
    row.id !== command.characterId ||
    row.inventoryRevision !== command.revision
  )
    throw new InventoryError('INV-03')
  if (row.currentHp <= 0 || (await readRewards(client, row.id)))
    throw new CombatError('COM-05')
  const location = outdoorLocations.find(({ id }) => id === command.locationId)
  const enemyId = location?.enemyIds.find((id) => id === command.enemyId)
  if (!location || !enemyId) throw new CombatError('COM-02')
  if (row.level < location.requiredLevel) throw new CombatError('COM-07')
  await client.query(
    'UPDATE character_gathering SET stopped = true WHERE character_id = $1',
    [row.id],
  )
  const searchUntil = now + 2000
  const enemy = enemies[enemyId]
  const battle: Battle = {
    id: command.battleId,
    revision: 0,
    locationId: location.id,
    enemyId,
    hp: enemy.stats.hp,
    searchUntil,
    mastery: initialSkills(row),
    initiative: schedule(
      { player: 0, enemy: 0 },
      {
        player: effectiveAttributes(row, row.entries).speed,
        enemy: enemy.stats.speed,
      },
      searchUntil,
      'player',
    ),
  }
  // Advance the character revision so replaying start after a terminal action cannot open another fight.
  const updated = await updateCharacterInventory(client, row.id, row)
  await saveCombat(client, row.id, command.pageId, battle)
  return {
    battle: snapshot(battle, row, now),
    character: presentCharacter(updated, row.entries),
  }
}

async function win(client: PoolClient, row: StoredCharacter, battle: Battle) {
  const { gold, experience, loot } = rollVictory(enemies[battle.enemyId])
  const family = battle.mastery?.family
  const mastery = family
    ? masteryVictory(
        family,
        row.masteryRecords?.[family]?.xp ?? 0,
        enemies[battle.enemyId].experienceReward,
      )
    : undefined
  if (mastery && mastery.xp > 0) {
    await client.query(
      `INSERT INTO character_masteries (character_id, family, xp) VALUES ($1, $2, $3)
       ON CONFLICT (character_id, family) DO UPDATE SET xp = EXCLUDED.xp`,
      [row.id, mastery.family, mastery.totalXp],
    )
  }
  const reward: RewardBundle = {
    id: randomUUID(),
    source: 'combat',
    mastery,
    gold,
    experience: Math.min(experience, remainingExperience(row)),
    items: loot.map(({ itemId, quantity }) => rewardItem(itemId, quantity)),
  }
  const updated = await updateCharacterInventory(client, row.id, {
    ...grantExperience(row, experience),
    gold: row.gold + gold,
  })
  await saveRewards(client, row.id, reward)
  await removeCombat(client, row.id)
  return {
    result: 'won' as const,
    event: battle.event,
    reward,
    character: presentCharacter(updated, row.entries),
  }
}

export function executeCombat(
  pool: Pool,
  userId: string,
  command: CombatCommand,
) {
  return characterTransaction(pool, userId, async (client, row) => {
    if (command.kind === 'mastery-seen') {
      if (row.id !== command.characterId) throw new InventoryError('INV-03')
      await client.query(
        'UPDATE character_masteries SET seen_level = GREATEST(seen_level, $3) WHERE character_id = $1 AND family = $2',
        [
          row.id,
          command.family,
          Math.min(
            command.level,
            masteryLevel(row.masteryRecords?.[command.family]?.xp ?? 0),
          ),
        ],
      )
      return {}
    }
    const active = await activeCombat(client, row.id)
    const now = Date.now()
    if (command.kind === 'enter') {
      if (active && active.page_id !== command.pageId)
        await removeCombat(client, row.id)
      return { character: presentCharacter(row, row.entries) }
    }
    if (command.kind === 'abort') {
      if (
        active?.state.id === command.battleId &&
        active.page_id === command.pageId
      )
        await removeCombat(client, row.id)
      return {}
    }
    if (command.kind === 'start' && !active)
      return startBattle(client, row, command, now)
    const battle = active?.state
    if (
      !battle ||
      active.page_id !== command.pageId ||
      battle.id !== command.battleId
    )
      throw new CombatError(command.kind === 'start' ? 'COM-05' : 'COM-03')
    const respond = (character = row) => ({
      battle: snapshot(battle, character, now),
      character: presentCharacter(character, character.entries),
    })
    if (command.kind === 'start') return respond()

    const state = (battle.mastery ??= initialSkills(row))
    const initiative = battle.initiative
    const enemy = enemies[battle.enemyId].stats
    const player = effectiveAttributes(row, row.entries)
    const speeds = { player: player.speed, enemy: enemy.speed }
    if (command.kind === 'sync') {
      if (initiative.actor === 'enemy' && now >= initiative.readyAt + 450) {
        const protection = state.protection
        const upgraded =
          protection === 'defensive_stance' &&
          state.level >= skills.defensive_stance.upgrade
        const amount = Math.min(
          row.currentHp,
          enemyStrike(state, damage(enemy.strength, player.defense)),
        )
        const currentHp = remainingHp(row.currentHp, amount)
        const updated = await updateCharacterInventory(client, row.id, {
          ...row,
          currentHp: currentHp > 0 ? currentHp : Math.floor(row.maxHp / 2),
        })
        if (currentHp <= 0) {
          await removeCombat(client, row.id)
          return {
            result: 'lost' as const,
            event: { kind: 'hit' as const, amount, protection, upgraded },
            character: presentCharacter(updated, row.entries),
          }
        }
        battle.event = { kind: 'hit', amount, protection, upgraded }
        row = { ...updated, entries: row.entries }
        if (protection === 'counterattack') {
          battle.event = {
            kind: 'hit',
            amount,
            skillId: 'counterattack',
            protection,
            hits: [retaliate(battle, player, enemy)],
          }
          if (battle.hp === 0) return win(client, row, battle)
        }
        battle.revision++
        battle.initiative = afterTurn(initiative, speeds, now)
      }
    } else if (command.kind === 'action') {
      if (
        command.revision !== battle.revision ||
        initiative.actor !== 'player' ||
        now < initiative.readyAt
      )
        throw new CombatError('COM-04')
      let usedSkill: SkillId | undefined
      if (command.action === 'skill') {
        if (!canUseSkill(state, command.skillId))
          throw new CombatError('COM-09')
        usedSkill = command.skillId
      }
      if (command.action === 'attack' || usedSkill) {
        battle.event = playerAttack(battle, state, player, enemy, usedSkill)
        if (battle.hp === 0) return win(client, row, battle)
      } else if (command.action === 'flee') {
        if (randomInt(10_000) < fleeChance(player.speed, enemy.speed) * 100) {
          await removeCombat(client, row.id)
          return {
            result: 'fled' as const,
            character: presentCharacter(row, row.entries),
          }
        }
        battle.event = { kind: 'fleeFailed' }
      } else if (command.action === 'use') {
        const { next, progression } = resolveInventory(
          row,
          'use',
          command.entryId,
          command.quantity,
        )
        await persistEntries(client, row.id, row.entries, next.entries)
        const updated = await updateCharacterInventory(
          client,
          row.id,
          progression,
        )
        battle.event = {
          kind: 'consume',
          amount: next.currentHp - row.currentHp,
        }
        row = { ...updated, entries: next.entries }
      }
      advanceCooldowns(state)
      if (usedSkill) setCooldown(state, usedSkill)
      battle.revision++
      battle.initiative = afterTurn(initiative, speeds, now)
    }
    await saveCombat(client, row.id, command.pageId, battle)
    return respond()
  })
}
