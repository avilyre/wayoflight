import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'

export default async function globalSetup() {
  const directory = await mkdtemp(join(tmpdir(), 'wayoflight-playwright-'))
  process.env.WAYOFLIGHT_E2E_INVENTORY_STATE = join(directory, 'inventory.json')
  return () => rm(directory, { recursive: true, force: true })
}
