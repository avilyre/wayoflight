import type { Family, Skill, SkillId } from '@/shared/lib/mastery'
import { getGameImage } from '@/shared/lib/game-images'
import { Text } from '@/shared/ui/text'

export const familyNames: Record<Family, string> = {
  sword: 'Espada',
  bow: 'Arco',
}

export const skillCopy = {
  power_strike: {
    name: 'Golpe Poderoso',
    effect: 'Causa 150% do dano básico.',
    upgrade: 'Passa a causar 165% do dano básico.',
  },
  defensive_stance: {
    name: 'Postura Defensiva',
    effect:
      'Reduz em 75% o próximo golpe recebido. Após defender, seu próximo ataque básico causa 50% a mais de dano.',
    upgrade: 'A redução sobe para 85%.',
  },
  counterattack: {
    name: 'Contra-ataque',
    effect:
      'Reduz em 50% o próximo golpe recebido. Se sobreviver, responde com 125% do dano básico.',
  },
  precise_shot: {
    name: 'Disparo Preciso',
    effect:
      'Causa 135% do dano básico e marca o alvo. A próxima ação ofensiva causa 20% a mais de dano.',
    upgrade: 'O disparo passa a causar 150% do dano básico.',
  },
  double_shot: {
    name: 'Disparo Duplo',
    effect:
      'Dispara duas flechas de 75% do dano básico. A marca beneficia as duas. Compartilha recarga com Flecha Perfurante.',
    upgrade: 'Cada flecha passa a causar 80% do dano básico.',
  },
  piercing_arrow: {
    name: 'Flecha Perfurante',
    effect:
      'Causa 123% do dano básico calculado com apenas 30% da defesa do alvo. Compartilha recarga com Disparo Duplo.',
  },
} satisfies Record<SkillId, { name: string; effect: string; upgrade?: string }>

export function SkillIcon({
  id,
  className,
}: {
  id: SkillId
  className?: string
}) {
  return (
    <img
      src={getGameImage('skills', id)}
      alt=""
      className={className}
      draggable={false}
    />
  )
}

export function SkillDetails({
  skill,
  level,
}: {
  skill: Skill
  level: number
}) {
  const copy = skillCopy[skill.id]
  const locked = level < skill.level
  return (
    <details className="rounded-md border border-[var(--border)] bg-[var(--panel-muted)] p-2">
      <summary className="flex min-h-11 cursor-pointer items-center gap-3">
        <SkillIcon id={skill.id} className="size-11 shrink-0 rounded-md" />
        <span className="min-w-0">
          <Text variant="body-sm">{copy.name}</Text>
          <Text as="span" variant="body-sm" tone="secondary" className="block">
            {locked
              ? `Requer nível ${skill.level}`
              : `Recarga de ${skill.cooldown} ações`}
          </Text>
        </span>
      </summary>
      <SkillEffect skill={skill} level={level} />
    </details>
  )
}

export function SkillEffect({ skill, level }: { skill: Skill; level: number }) {
  const copy = skillCopy[skill.id]

  return (
    <>
      <Text as="p" variant="body-sm" className="mt-2">
        {copy.effect}
      </Text>
      {skill.upgrade && 'upgrade' in copy && (
        <Text as="p" variant="body-sm" className="mt-1">
          {level >= skill.upgrade
            ? 'Aprimoramento adquirido'
            : `Aprimoramento no nível ${skill.upgrade}`}
          . {copy.upgrade}
        </Text>
      )}
    </>
  )
}
