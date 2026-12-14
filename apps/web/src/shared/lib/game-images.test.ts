// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import { gameImages, getCharacterImage, getGameImage } from './game-images'

it('resolves every catalog entry to a local WebP and covers the full interface collection', () => {
  const files = readdirSync(
    new URL('../../../public/assets/interface/', import.meta.url),
  )
  expect(files.sort()).toEqual(
    gameImages.interface.map((name) => `${name}.webp`).sort(),
  )

  for (const url of [
    ...gameImages.interface.map((key) => getGameImage('interface', key)),
    ...gameImages.characters.map((key) => getGameImage('characters', key)),
  ]) {
    const data = readFileSync(new URL(`../../../public${url}`, import.meta.url))
    expect(data.toString('ascii', 0, 4)).toBe('RIFF')
    expect(data.toString('ascii', 8, 12)).toBe('WEBP')
    expect(data.readUInt32LE(4) + 8).toBe(data.length)
  }
  expect(getCharacterImage('missing', 'body')).toBeUndefined()
})
