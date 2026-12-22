import type { Family, Skill, SkillId } from '@/shared/lib/mastery'
import { getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { ListEntry } from '@/shared/ui/list-entry'
import { Text } from '@/shared/ui/text'
import { DetailDescription } from '../detail-description'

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

export function SkillLevel({ level }: { level: number }) {
  return (
    <strong className="whitespace-nowrap font-bold text-[var(--text-secondary)]">
      Nv. {level}
    </strong>
  )
}

export function SkillDescription({
  children,
  upgradeLevel,
}: {
  children: string
  upgradeLevel?: number
}) {
  return (
    <DetailDescription>
      {upgradeLevel !== undefined && (
        <>
          <SkillLevel level={upgradeLevel} />:{' '}
        </>
      )}
      {children.split(/(\d+%)/).map((part, index) =>
        part.endsWith('%') ? (
          <span key={index} className="text-[var(--success)]">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </DetailDescription>
  )
}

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

export function SkillDetailSheet({
  skill,
  level,
  onClose,
  showUnlock = true,
}: {
  skill: Skill
  showUnlock?: boolean
  level: number
  onClose: () => void
}) {
  const copy = skillCopy[skill.id]
  const upgraded = skill.upgrade !== undefined && level >= skill.upgrade

  return (
    <BottomSheet
      open
      title={copy.name}
      subtitle="Habilidade"
      icon={
        <SkillIcon
          id={skill.id}
          className="size-10 rounded-md object-contain"
        />
      }
      onClose={onClose}
    >
      <div className="space-y-3 p-4">
        <SkillDescription>{copy.effect(upgraded)}</SkillDescription>
        <section className="space-y-1">
          <Text as="h3" variant="label-mono">
            Tempo de recarga
          </Text>
          <DetailDescription>{formatTurns(skill.cooldown)}</DetailDescription>
        </section>
        {showUnlock && level < skill.level && (
          <section className="space-y-1">
            <Text as="h3" variant="label-mono">
              Desbloqueio
            </Text>
            <DetailDescription>
              <SkillLevel level={skill.level} />
            </DetailDescription>
          </section>
        )}
        {skill.upgrade !== undefined && !upgraded && 'upgrade' in copy && (
          <section className="space-y-1">
            <Text as="h3" variant="label-mono">
              Aprimoramento
            </Text>
            <SkillDescription upgradeLevel={skill.upgrade}>
              {copy.upgrade}
            </SkillDescription>
          </section>
        )}
      </div>
    </BottomSheet>
  )
}

export function SkillListEntry({
  skill,
  locked = false,
  onClick,
}: {
  skill: Skill
  locked?: boolean
  onClick?: () => void
}) {
  return (
    <ListEntry
      icon={<SkillIcon id={skill.id} className="size-full rounded-full" />}
      title={skillCopy[skill.id].name}
      description={
        locked
          ? `Requer nível ${skill.level}`
          : `Recarga de ${formatTurns(skill.cooldown)}`
      }
      locked={locked}
      opensDialog={Boolean(onClick)}
      onClick={onClick}
    />
  )
}
