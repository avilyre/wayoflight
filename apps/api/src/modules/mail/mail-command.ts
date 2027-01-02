import { randomUUID } from 'node:crypto'
import type { Pool } from 'pg'
import {
  presentCharacter,
  updateCharacterInventory,
} from '../characters/character-store.js'
import { characterTransaction } from '../characters/character-transaction.js'
import { activeCombat } from '../combat/combat-store.js'
import { describeAcquisition } from '../inventory/inventory-acquisition.js'
import {
  addItem,
  InventoryError,
  maxPostgresInteger,
} from '../inventory/inventory-engine.js'
import { persistEntries } from '../inventory/inventory-store.js'
import { readRewards } from '../rewards/reward-store.js'
import { hasMailRewards, MailError } from './mail-engine.js'
import { presentMail } from './mail-presenter.js'
import {
  deleteExpiredMail,
  hasUnreadMail,
  lockMail,
  markMailClaimed,
  markMailRead,
} from './mail-store.js'

export interface MarkMailReadCommand {
  characterId: string
  mailId: string
}

export interface ClaimMailCommand {
  characterId: string
  revision: number
  mailId: string
}

export function executeMarkMailRead(
  pool: Pool,
  userId: string,
  command: MarkMailReadCommand,
) {
  return characterTransaction(pool, userId, async (client, character) => {
    if (character.id !== command.characterId) throw new InventoryError('INV-03')
    await deleteExpiredMail(client, character.id)
    const mail = await lockMail(client, character.id, command.mailId)
    if (!mail) throw new MailError('MAIL-02')
    if (hasMailRewards(mail) && mail.claimedAt === null)
      throw new MailError('MAIL-03')
    const updated = mail.readAt ? mail : await markMailRead(client, mail.id)
    const hasUnread = await hasUnreadMail(client, character.id)
    return {
      mail: presentMail(updated),
      cityStatus: { mail: { hasUnread } },
    }
  })
}

export function executeClaimMail(
  pool: Pool,
  userId: string,
  command: ClaimMailCommand,
) {
  return characterTransaction(pool, userId, async (client, character) => {
    if (
      character.id !== command.characterId ||
      character.inventoryRevision !== command.revision
    )
      throw new InventoryError('INV-03')
    if (await activeCombat(client, character.id))
      throw new InventoryError('INV-13')
    if (await readRewards(client, character.id)) throw new MailError('MAIL-04')

    await deleteExpiredMail(client, character.id)
    const mail = await lockMail(client, character.id, command.mailId)
    if (!mail) throw new MailError('MAIL-02')
    if (!hasMailRewards(mail)) throw new MailError('MAIL-03')

    if (mail.claimedAt !== null) {
      const hasUnread = await hasUnreadMail(client, character.id)
      return {
        character: presentCharacter(character, character.entries),
        mail: presentMail(mail),
        acquiredItems: [],
        acquiredGold: 0,
        cityStatus: { mail: { hasUnread } },
      }
    }

    if (character.gold + mail.gold > maxPostgresInteger)
      throw new MailError('MAIL-04')

    let nextEntries = character.entries
    const acquiredItems = []
    for (const reward of mail.rewards) {
      nextEntries = addItem(
        nextEntries,
        reward.itemId,
        reward.quantity,
        randomUUID,
      )
      acquiredItems.push(describeAcquisition(reward.itemId, reward.quantity))
    }

    if (nextEntries !== character.entries) {
      await persistEntries(client, character.id, character.entries, nextEntries)
    }
    const updatedCharacter = await updateCharacterInventory(
      client,
      character.id,
      { ...character, gold: character.gold + mail.gold },
    )
    const updatedMail = await markMailClaimed(client, mail.id)
    const hasUnread = await hasUnreadMail(client, character.id)

    return {
      character: presentCharacter(updatedCharacter, nextEntries),
      mail: presentMail(updatedMail),
      acquiredItems,
      acquiredGold: mail.gold,
      cityStatus: { mail: { hasUnread } },
    }
  })
}
