import type { Family, SkillId } from '@/shared/lib/mastery'

export const familyNames: Record<Family, string> = {
  sword: 'Espada',
  bow: 'Arco',
}

export const skillCopy = {
  power_strike: {
    name: 'Golpe Poderoso',
    effect: (upgraded) => `Causa ${upgraded ? 165 : 150}% do dano básico.`,
    upgrade: 'Passa a causar 165% do dano básico.',
  },
  defensive_stance: {
    name: 'Postura Defensiva',
    effect: (upgraded) =>
      `Reduz em ${upgraded ? 85 : 75}% o próximo golpe recebido. Após defender, seu próximo ataque básico causa 50% a mais de dano.`,
    upgrade: 'A redução sobe para 85%.',
  },
  counterattack: {
    name: 'Contra-ataque',
    effect: () =>
      'Reduz em 50% o próximo golpe recebido. Se sobreviver, responde com 125% do dano básico.',
  },
  precise_shot: {
    name: 'Disparo Preciso',
    effect: (upgraded) =>
      `Causa ${upgraded ? 150 : 135}% do dano básico e marca o alvo. A próxima ação ofensiva causa 20% a mais de dano.`,
    upgrade: 'O disparo passa a causar 150% do dano básico.',
  },
  double_shot: {
    name: 'Disparo Duplo',
    effect: (upgraded) =>
      `Dispara duas flechas de ${upgraded ? 80 : 75}% do dano básico. A marca beneficia as duas. Compartilha recarga com Flecha Perfurante.`,
    upgrade: 'Cada flecha passa a causar 80% do dano básico.',
  },
  piercing_arrow: {
    name: 'Flecha Perfurante',
    effect: () =>
      'Causa 123% do dano básico calculado com apenas 30% da defesa do alvo. Compartilha recarga com Disparo Duplo.',
  },
} satisfies Record<
  SkillId,
  { name: string; effect: (upgraded: boolean) => string; upgrade?: string }
>

export function formatTurns(turns: number) {
  return `${turns} ${turns === 1 ? 'turno' : 'turnos'}`
}
