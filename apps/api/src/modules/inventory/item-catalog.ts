export type Slot = 'weapon' | 'armor'
export type Attributes = Record<'strength' | 'defense' | 'speed', number>

type Definition = {
  name: string
  description: string
  image: string
} & (
  | { type: Slot; stackable: false; modifiers: Partial<Attributes> }
  | { type: 'consumable'; stackable: true; healing: number }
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
] as const
