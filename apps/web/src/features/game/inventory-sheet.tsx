import { Shield, Sword } from 'lucide-react'
import { getCharacterImage, getGameImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { CharacterPortrait } from '@/shared/ui/character-portrait'
import { ItemSlot } from '@/shared/ui/item-slot'
import { SlotGrid } from '@/shared/ui/slot-grid'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'
import { useState } from 'react'
import { ResourceBar, previewExperience } from './resource-bar'
import type { PlayerStatus } from './player-navbar'

export interface InventoryCharacter extends PlayerStatus {
  strength: number
  defense: number
  speed: number
  inventory: readonly []
}

const number = new Intl.NumberFormat('pt-BR')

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

function CharacterOverview({ player }: { player: InventoryCharacter }) {
  return (
    <section
      aria-label="Visão geral do personagem"
      className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 sm:gap-6"
    >
      <CharacterArtwork modelId={player.modelId} name={player.name} />
      <div className="space-y-3">
        <Panel className="space-y-2 p-3">
          <Text as="h3" variant="label-mono" tone="primary">
            Status
          </Text>
          <dl className="space-y-1 text-sm">
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt>Nível</dt>
              <dd>{player.level}</dd>
            </div>
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1">
              <dt className="row-start-1">Vida</dt>
              <dd className="contents">
                <div className="row-start-1 text-right">
                  {player.currentHp}/{player.maxHp}
                </div>
                <div className="col-span-2">
                  <ResourceBar
                    resource="health"
                    value={player.currentHp}
                    max={player.maxHp}
                  />
                </div>
              </dd>
            </div>
            <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1">
              <dt className="row-start-1">XP</dt>
              <dd className="contents">
                <div className="row-start-1 text-right">
                  {previewExperience.value}/{previewExperience.max}
                </div>
                <div className="col-span-2">
                  <ResourceBar resource="experience" {...previewExperience} />
                </div>
              </dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-2">
              <dt>Ouro</dt>
              <dd>{number.format(player.gold)}</dd>
            </div>
          </dl>
        </Panel>
        <Panel className="space-y-2 p-3">
          <Text as="h3" variant="label-mono" tone="primary">
            Atributos
          </Text>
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
                <dd>{number.format(value)}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </section>
  )
}

function EquipmentSlots() {
  return (
    <Panel className="space-y-3 p-3">
      <Text as="h3" id="equipment-title" variant="label-mono" tone="primary">
        Equipamentos
      </Text>
      <SlotGrid labelledBy="equipment-title">
        <li>
          <ItemSlot label="Arma, espaço vazio">
            <Sword />
          </ItemSlot>
        </li>
        <li>
          <ItemSlot label="Armadura, espaço vazio">
            <Shield />
          </ItemSlot>
        </li>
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
  onClose,
}: {
  open: boolean
  player: InventoryCharacter
  onClose: () => void
}) {
  return (
    <BottomSheet
      open={open}
      title="Inventário"
      subtitle={player.name}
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
        <CharacterOverview player={player} />
        <EquipmentSlots />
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
            <Text variant="body-sm">{player.inventory.length} itens</Text>
          </div>
          <SlotGrid labelledBy="inventory-items-title">
            {Array.from({ length: 10 }, (_, index) => (
              <li key={index}>
                <ItemSlot label={`Espaço de item ${index + 1} vazio`} />
              </li>
            ))}
          </SlotGrid>
        </Panel>
      </div>
    </BottomSheet>
  )
}
