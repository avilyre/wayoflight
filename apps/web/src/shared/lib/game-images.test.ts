// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import {
  gameImages,
  getCharacterImage,
  getGameImage,
  getItemImage,
  resolveGameImage,
} from './game-images'

it('resolves every catalog entry to a local WebP and covers the full interface collection', () => {
  for (const category of [
    'interface',
    'city',
    'equipments',
    'materials',
    'enemies',
    'tools',
  ] as const) {
    const files = readdirSync(
      new URL(`../../../public/assets/${category}/`, import.meta.url),
    )
    expect(files.sort()).toEqual(
      gameImages[category].map((name) => `${name}.webp`).sort(),
    )
  }

  for (const url of [
    ...gameImages.enemies.map((key) => getGameImage('enemies', key)),
    ...gameImages.city.map((key) => getGameImage('city', key)),
    ...gameImages.interface.map((key) => getGameImage('interface', key)),
    ...(['equipments', 'materials', 'tools'] as const).flatMap((category) =>
      gameImages[category].map((key) => getItemImage(`${category}/${key}`)!),
    ),
    ...gameImages.characters.map((key) => getGameImage('characters', key)),
  ]) {
    const data = readFileSync(new URL(`../../../public${url}`, import.meta.url))
    expect(data.toString('ascii', 0, 4)).toBe('RIFF')
    expect(data.toString('ascii', 8, 12)).toBe('WEBP')
    expect(data.readUInt32LE(4) + 8).toBe(data.length)
  }
  expect(getCharacterImage('male-01', 'body')).toBe(
    '/assets/characters/male-01/body.webp',
  )
  expect(getCharacterImage('male-01', 'body', 'sword')).toBe(
    '/assets/characters/male-01/body-sword.webp',
  )
  expect(getCharacterImage('male-01', 'body', 'bow')).toBe(
    '/assets/characters/male-01/body-bow.webp',
  )
  expect(getCharacterImage('male-01', 'portrait', 'sword')).toBe(
    '/assets/characters/male-01/portrait.webp',
  )
  expect(getCharacterImage('missing', 'body')).toBeUndefined()
  expect(getCharacterImage('missing', 'body', 'sword')).toBeUndefined()
})

it('resolves only registered location artwork, resource and enemy keys', () => {
  expect(resolveGameImage('city/mine')).toBe('/assets/city/mine.webp')
  expect(resolveGameImage('materials/stone')).toBe(
    '/assets/materials/stone.webp',
  )
  expect(resolveGameImage('enemies/king_goblin')).toBe(
    '/assets/enemies/king_goblin.webp',
  )
  expect(resolveGameImage('enemies/../wolf')).toBeUndefined()
  expect(resolveGameImage('https://example.com/wolf.webp')).toBeUndefined()
})
