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
const experiencePerStar = 1

const catalog = new Map<string, Definition>([
  [
    'weapon_simple_sword',
    {
      name: 'Espada Simples',
      description: 'Uma lâmina modesta, comum entre aventureiros iniciantes.',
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
      description: 'Uma armadura leve de couro, própria para longas jornadas.',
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
      description: `Um elixir rubro que recupera ${healthPotionHealing} HP.`,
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
      description: `Uma estrela cintilante que concede ${experiencePerStar} XP.`,
      image: 'materials/star',
      type: 'consumable',
      stackable: true,
      experiencePerUnit: experiencePerStar,
    },
  ],
  [
    'weapon_iron_axe',
    {
      name: 'Machado de Ferro',
      description: 'Um machado pesado, forjado em ferro bruto.',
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
      description: 'Placas de ferro sobrepostas, marcadas pelo uso.',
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
