import type { Mastery } from '@/shared/lib/mastery'
import { SkillSlots } from './masteries/skill-slots'
import { InventorySection } from './inventory-section'
import { AchievementSlots } from './achievements/achievement-slots'
import type {
  Achievement,
  AchievementSlot,
} from './achievements/achievement-api'
import { numberFormatter } from '@/shared/lib/number-format'
import { Shield, Sword } from 'lucide-react'
import {
  getCharacterImage,
  getGameImage,
  getItemImage,
} from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { CharacterPortrait } from '@/shared/ui/character-portrait'
import { ItemSlot } from '@/shared/ui/item-slot'
import { SlotGrid } from '@/shared/ui/slot-grid'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'
import { useState } from 'react'
import { ExperienceBar, ResourceBar } from './resource-bar'
import { GoldAmount, PlayerLevel } from './player-status-display'
import type { PlayerStatus } from './player-navbar'

import type {
  Character,
  GearSlot,
  InventoryEntry,
} from '@/shared/lib/character'

export function InventoryItemSlot({
  entry,
  onSelect,
}: {
  entry: InventoryEntry
  onSelect: (id: string) => void
}) {
  const image = getItemImage(entry.image)
  return (
    <ItemSlot
      label={entry.name}
      quantity={entry.quantity}
      stackable={entry.stackable}
      onClick={() => onSelect(entry.id)}
    >
      {image && <img src={image} alt="" />}
    </ItemSlot>
  )
}

function CharacterArtwork({
  modelId,
  name,
}: Pick<PlayerStatus, 'modelId' | 'name'>) {
  const [failedSource, setFailedSource] = useState<string>()
  const source = getCharacterImage(modelId, 'body')

  return (
    <div className="relative isolate grid min-w-0 place-items-center">
      <div
        aria-hidden="true"
        className="absolute top-1/2 aspect-square w-full max-w-64 -translate-y-1/2 rounded-full border border-[var(--bronze-highlight)]/40 shadow-[var(--shadow-ornament)]"
      >
        <div className="absolute inset-2 rounded-full border border-dashed border-[var(--gold-primary)]/30" />
      </div>
      {source && source !== failedSource ? (
        <img
          loading="lazy"
          src={source}
          alt={`Personagem ${name} de corpo inteiro`}
          className="relative h-72 w-full object-contain sm:h-96"
          onError={() => setFailedSource(source)}
        />
      ) : (
        <CharacterPortrait
          modelId={modelId}
          name={name}
          className="relative size-24"
        />
      )}
    </div>
  )
}

function CharacterOverview({
  player,
  achievements,
  onAchievements,
  equippedMastery,
  onMasteries,
}: {
  equippedMastery?: Mastery
  onMasteries?: () => void
  player: Character
  achievements: readonly Achievement[]
  onAchievements?: (slot: AchievementSlot, achievementId?: string) => void
}) {
  return (
    <section
      aria-label="Visão geral do personagem"
      className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-3 sm:gap-6"
    >
      <div className="pt-2 sm:pt-3">
        <CharacterArtwork modelId={player.modelId} name={player.name} />
      </div>
      <div className="space-y-3">
        <Panel className="space-y-2 p-3">
          <Text as="h3" variant="label-mono" tone="primary">
            Status
          </Text>
          <div className="space-y-1 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <PlayerLevel level={player.level} />
              <div className="ml-auto">
                <GoldAmount gold={numberFormatter.format(player.gold)} />
              </div>
            </div>
            <ResourceBar
              resource="health"
              value={player.currentHp}
              max={player.maxHp}
            />
            <ExperienceBar
              value={player.experience}
              max={player.experienceForNextLevel}
            />
          </div>
        </Panel>
        <InventorySection title="Atributos" defaultOpen>
          <dl className="space-y-1 text-sm">
            {(
              [
                ['Força', player.strength],
                ['Defesa', player.defense],
                ['Velocidade', player.speed],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className="flex flex-wrap justify-between gap-x-2"
              >
                <dt>{label}</dt>
                <dd>{numberFormatter.format(value)}</dd>
              </div>
            ))}
          </dl>
        </InventorySection>
        {onMasteries && (
          <SkillSlots mastery={equippedMastery} onOpen={onMasteries} />
        )}
        {onAchievements && (
          <AchievementSlots
            achievements={achievements}
            onOpen={onAchievements}
          />
        )}
      </div>
    </section>
  )
}

function EquipmentSlots({
  player,
  onSelect,
}: {
  player: Character
  onSelect: (id: string) => void
}) {
  const slots = [
    ['weapon', 'Arma', Sword],
    ['armor', 'Armadura', Shield],
  ] as const satisfies readonly (readonly [GearSlot, string, typeof Sword])[]

  return (
    <Panel className="space-y-3 p-3">
      <Text as="h3" id="equipment-title" variant="label-mono" tone="primary">
        Equipamentos
      </Text>
      <SlotGrid labelledBy="equipment-title">
        {slots.map(([slot, label, Icon]) => {
          const entry = player.equipment[slot]
          return (
            <li key={slot}>
              {entry ? (
                <InventoryItemSlot entry={entry} onSelect={onSelect} />
              ) : (
                <ItemSlot label={`${label}, espaço vazio`} placeholder>
                  <Icon />
                </ItemSlot>
              )}
            </li>
          )
        })}
        {[3, 4, 5].map((position) => (
          <li key={position}>
            <ItemSlot
              label={`Espaço de equipamento ${position} bloqueado`}
              locked
            />
          </li>
        ))}
      </SlotGrid>
    </Panel>
  )
}

export function InventorySheet({
  open,
  player,
  achievements = [],
  onAchievements,
  onMasteries,
  equippedMastery,
  onClose,
  onSelect,
}: {
  open: boolean
  player: Character
  achievements?: readonly Achievement[]
  onAchievements?: (slot: AchievementSlot, achievementId?: string) => void
  onMasteries?: () => void
  equippedMastery?: Mastery
  onClose: () => void
  onSelect: (id: string) => void
}) {
  return (
    <BottomSheet
      open={open}
      title="Inventário"
      size="expanded"
      onClose={onClose}
      icon={
        <img
          src={getGameImage('interface', 'backpack')}
          alt=""
          className="size-10"
        />
      }
    >
      <div className="mx-auto max-w-4xl space-y-4 p-3 sm:p-5">
        <CharacterOverview
          player={player}
          achievements={achievements}
          onAchievements={onAchievements}
          equippedMastery={equippedMastery}
          onMasteries={onMasteries}
        />
        <EquipmentSlots player={player} onSelect={onSelect} />
        <Panel className="space-y-3 p-3">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
            <Text
              as="h3"
              id="inventory-items-title"
              variant="label-mono"
              tone="primary"
            >
              Itens
            </Text>
            <Text variant="body-sm">
              {player.inventory.length}{' '}
              {player.inventory.length === 1 ? 'item' : 'itens'}
            </Text>
          </div>
          <SlotGrid labelledBy="inventory-items-title">
            {player.inventory.map((entry) => (
              <li key={entry.id}>
                <InventoryItemSlot entry={entry} onSelect={onSelect} />
              </li>
            ))}
            {Array.from(
              { length: player.inventoryCapacity - player.inventory.length },
              (_, index) => (
                <li key={index}>
                  <ItemSlot
                    label={`Espaço de item ${player.inventory.length + index + 1} vazio`}
                  />
                </li>
              ),
            )}
          </SlotGrid>
        </Panel>
      </div>
    </BottomSheet>
  )
}
