import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Character } from '../character-api'
import { CharacterCardRedesign } from './character-card-redesign'

afterEach(cleanup)

function createCharacter(overrides?: Partial<Character>): Character {
  return {
    id: 'char-1',
    name: 'Gaelian',
    modelId: 'male-01',
    level: 6,
    experience: 18,
    experienceForNextLevel: 120,
    gold: 268,
    currentHp: 28,
    maxHp: 120,
    strength: 12,
    defense: 10,
    speed: 11,
    baseAttributes: { strength: 12, defense: 10, speed: 11 },
    inventory: [],
    equipment: { weapon: null, armor: null },
    inventoryCapacity: 10,
    achievementsRevision: 0,
    inventoryRevision: 0,
    ...overrides,
  }
}

describe('CharacterCardRedesign', () => {
  it('renders the village background and dynamic base body artwork for an unarmed character', () => {
    const onPlay = vi.fn()
    const onCreate = vi.fn()
    const { container } = render(
      <CharacterCardRedesign
        character={createCharacter()}
        onPlay={onPlay}
        onCreate={onCreate}
      />,
    )

    const button = screen.getByRole('button', { name: 'Jogar com Gaelian' })
    expect(button.textContent).toContain('Gaelian')
    expect(button.textContent).toContain('Nível 6')

    const background = container.querySelector(
      'img[src="/assets/city/entrance.webp"]',
    )
    expect(background).toBeTruthy()

    const artwork = container.querySelector('[data-character-artwork]')
    expect(artwork?.getAttribute('src')).toBe(
      '/assets/characters/male-01/body.webp',
    )

    fireEvent.click(button)
    expect(onPlay).toHaveBeenCalledTimes(1)
    expect(onCreate).not.toHaveBeenCalled()
  })

  it.each([
    ['sword', '/assets/characters/male-01/body-sword.webp'],
    ['bow', '/assets/characters/male-01/body-bow.webp'],
  ] as const)(
    'updates the dynamic character artwork when a %s weapon is equipped',
    (family, expectedSrc) => {
      const { container } = render(
        <CharacterCardRedesign
          character={createCharacter({
            equipment: {
              armor: null,
              weapon: {
                id: 'wpn-1',
                name: 'Arma',
                description: 'Arma equipada',
                image: 'equipments/adventure_sword',
                masteryFamily: family,
                type: 'weapon',
                stackable: false,
                modifiers: { strength: 4 },
                quantity: 1,
                equippedSlot: 'weapon',
                projectedAttributes: null,
              },
            },
          })}
          onPlay={vi.fn()}
          onCreate={vi.fn()}
        />,
      )

      const artwork = container.querySelector('[data-character-artwork]')
      expect(artwork?.getAttribute('src')).toBe(expectedSrc)
    },
  )

  it('renders Criar Personagem without level or character artwork when no character exists', () => {
    const onPlay = vi.fn()
    const onCreate = vi.fn()
    const { container } = render(
      <CharacterCardRedesign
        character={null}
        onPlay={onPlay}
        onCreate={onCreate}
      />,
    )

    const button = screen.getByRole('button', { name: 'Criar Personagem' })
    expect(button.textContent).not.toMatch(/Nível/)
    expect(
      container.querySelector('img[src="/assets/city/entrance.webp"]'),
    ).toBeTruthy()
    expect(container.querySelector('[data-character-artwork]')).toBeNull()

    fireEvent.click(button)
    expect(onCreate).toHaveBeenCalledTimes(1)
    expect(onPlay).not.toHaveBeenCalled()
  })
})
