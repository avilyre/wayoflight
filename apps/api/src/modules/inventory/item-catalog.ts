export type Slot = 'weapon' | 'armor'
import type { Attributes } from '../characters/character-stats.js'
export type { Attributes } from '../characters/character-stats.js'

type Definition = {
  name: string
  description: string
  image: string
} & (
  | { type: Slot; stackable: false; modifiers: Partial<Attributes> }
  | { type: 'consumable'; stackable: true; healing: number }
  | { type: 'consumable'; stackable: true; experiencePerUnit: number }
)

const healthPotionHealing = 30

const catalog = new Map<string, Definition>([
  [
    'weapon_simple_sword',
    {
      name: 'Espada Simples',
      description:
        'Uma espada básica, confiável para quem está começando a jornada.',
      image: 'equipments/adventure_sword',
      type: 'weapon',
      stackable: false,
      modifiers: { strength: 3 },
    },
  ],
  [
    'armor_simple',
    {
      name: 'Armadura Simples',
      description:
        'Uma proteção básica que oferece defesa sem comprometer a mobilidade.',
      image: 'equipments/leather_armor',
      type: 'armor',
      stackable: false,
      modifiers: { defense: 3 },
    },
  ],
  [
    'cons_health_potion',
    {
      name: 'Poção de Vida',
      description: `Recupera até ${healthPotionHealing} HP, sem ultrapassar a vida máxima.`,
      image: 'materials/health_potion',
      type: 'consumable',
      stackable: true,
      healing: healthPotionHealing,
    },
  ],
  [
    'cons_experience',
    {
      name: 'Experiência',
      description: 'Concede 1 ponto de experiência por unidade.',
      image: 'materials/star',
      type: 'consumable',
      stackable: true,
      experiencePerUnit: 1,
    },
  ],
  [
    'weapon_iron_axe',
    {
      name: 'Machado de Ferro',
      description: 'Aumenta a força e reduz a velocidade.',
      image: 'equipments/steel_axe',
      type: 'weapon',
      stackable: false,
      modifiers: { strength: 10, speed: -4 },
    },
  ],
  [
    'armor_iron',
    {
      name: 'Armadura de Ferro',
      description: 'Aumenta a defesa e reduz a velocidade.',
      image: 'equipments/steel_armor',
      type: 'armor',
      stackable: false,
      modifiers: { defense: 8, speed: -2 },
    },
  ],
])

export function itemDefinition(id: string) {
  const definition = catalog.get(id)
  if (!definition) throw new Error(`Unknown catalog item: ${id}`)
  return definition
}

export const starterKit = [
  ['weapon_simple_sword', 1],
  ['armor_simple', 1],
  ['cons_health_potion', 5],
  ['cons_experience', 9_000],
  ['weapon_iron_axe', 1],
  ['armor_iron', 1],
] as const
