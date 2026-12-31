import type { Family } from '../masteries/mastery-catalog.js'
import type { Attributes } from '../characters/character-stats.js'

import { chests } from './chest-catalog.js'
import { materials } from './material-catalog.js'

export type Slot = 'weapon' | 'armor'

type Definition = {
  name: string
  description: string
  image: string
} & (
  | { type: 'material'; stackable: true }
  | {
      type: Slot
      stackable: false
      modifiers: Partial<Attributes>
      masteryFamily?: Family
    }
  | { type: 'consumable'; stackable: true; healing: number }
  | { type: 'consumable'; stackable: true; opensChest: true }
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
      masteryFamily: 'sword',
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
      name: 'Poção P',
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

const materialDefinitions = new Map<string, Definition>(
  Object.entries(materials).map(
    ([id, { name, description, image, type, stackable }]) => [
      id,
      { name, description, image, type, stackable },
    ],
  ),
)

export function itemDefinition(id: string) {
  const definition = catalog.get(id) ?? materialDefinitions.get(id)
  if (!definition) throw new Error(`Unknown catalog item: ${id}`)
  return definition
}

const combatGear: ReadonlyArray<
  readonly [string, string, string, string, Slot, Partial<Attributes>, Family?]
> = [
  [
    'weapon_reinforced_sword',
    'Espada Reforçada',
    'Uma lâmina robusta com empunhadura reforçada para combates mais intensos.',
    'adventure_sword',
    'weapon',
    { strength: 5 },
    'sword',
  ],
  [
    'weapon_iron_sword',
    'Espada de Ferro',
    'Uma espada forjada em ferro maciço, equilibrada e confiável em batalha.',
    'long_sword',
    'weapon',
    { strength: 7 },
    'sword',
  ],
  [
    'weapon_steel_sword',
    'Espada de Aço',
    'Uma lâmina de aço temperado com fio superior, digna de guerreiros experientes.',
    'steel_sword',
    'weapon',
    { strength: 9 },
    'sword',
  ],
  [
    'weapon_compound_bow',
    'Arco Composto',
    'Um arco de curvatura precisa que combina força de impacto e disparos velozes.',
    'compound_bow',
    'weapon',
    { strength: 4, speed: 5 },
    'bow',
  ],
  [
    'armor_reinforced',
    'Armadura Reforçada',
    'Couro espesso com reforços costurados que absorvem golpes sem pesar nos passos.',
    'leather_armor',
    'armor',
    { defense: 5 },
  ],
  [
    'cloak_explorer',
    'Capa do Explorador',
    'Uma capa resistente de tecido e pele, feita para viagens longas e movimentos ágeis.',
    'adventure_cloak',
    'armor',
    { defense: 1.5, speed: 5 },
  ],
  [
    'armor_steel',
    'Armadura de Aço',
    'Placas de aço polido de alta resistência, oferecendo defesa sólida ao custo de mobilidade.',
    'steel_armor',
    'armor',
    { defense: 12, speed: -4 },
  ],
]

for (const [
  id,
  name,
  description,
  image,
  type,
  modifiers,
  masteryFamily,
] of combatGear)
  catalog.set(id, {
    name,
    description,
    image: 'equipments/' + image,
    type,
    stackable: false,
    modifiers,
    ...(masteryFamily ? { masteryFamily } : {}),
  })

for (const [id, name, image, healing] of [
  ['cons_health_medium_potion', 'Poção M', 'health_potion', 60],
  ['cons_honey', 'Mel', 'honey', 12],
] as const)
  catalog.set(id, {
    name,
    description: `Recupera até ${healing} HP.`,
    image: 'materials/' + image,
    type: 'consumable',
    stackable: true,
    healing,
  })

catalog.set('weapon_simple_bow', {
  name: 'Arco Simples',
  description: 'Um arco leve e simples, favorecendo disparos rápidos.',
  image: 'equipments/adventure_bow',
  type: 'weapon',
  stackable: false,
  modifiers: { strength: 2, speed: 3 },
  masteryFamily: 'bow',
})

for (const [id, { name }] of Object.entries(chests))
  catalog.set(id, {
    name,
    description: 'Contém um item aleatório.',
    image: 'interface/chest',
    type: 'consumable',
    stackable: true,
    opensChest: true,
  })

catalog.set('weapon_reinforced_bow', {
  name: 'Arco Reforçado',
  description: 'Um arco mais resistente que mantém a agilidade dos disparos.',
  image: 'equipments/adventure_bow',
  type: 'weapon',
  stackable: false,
  modifiers: { strength: 3, speed: 4 },
  masteryFamily: 'bow',
})

catalog.set('weapon_steel_bow', {
  name: 'Arco de Aço',
  description: 'Um arco avançado construído para disparos rápidos e precisos.',
  image: 'equipments/compound_bow',
  type: 'weapon',
  stackable: false,
  modifiers: { strength: 5, speed: 6 },
  masteryFamily: 'bow',
})

catalog.set('cloak_simple', {
  name: 'Capa Simples',
  description: 'Uma capa leve que favorece movimentos rápidos.',
  image: 'equipments/adventure_cloak',
  type: 'armor',
  stackable: false,
  modifiers: { defense: 0, speed: 3 },
})

catalog.set('cloak_reinforced', {
  name: 'Capa Reforçada',
  description:
    'Uma capa reforçada que oferece mobilidade com um pouco mais de proteção.',
  image: 'equipments/adventure_cloak',
  type: 'armor',
  stackable: false,
  modifiers: { defense: 1, speed: 4 },
})

catalog.set('cloak_adventurer', {
  name: 'Capa do Aventureiro',
  description:
    'Uma capa refinada que oferece excelente mobilidade para aventureiros experientes.',
  image: 'equipments/master_cloak',
  type: 'armor',
  stackable: false,
  modifiers: { defense: 2, speed: 6 },
})

catalog.set('cons_health_large_potion', {
  name: 'Poção G',
  description: 'Recupera até 110 HP.',
  image: 'materials/health_potion',
  type: 'consumable',
  stackable: true,
  healing: 110,
})

export function weaponMastery(id: string | undefined) {
  const definition = id ? itemDefinition(id) : undefined
  return definition?.type === 'weapon' ? definition.masteryFamily : undefined
}
