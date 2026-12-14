import { useState } from 'react'
import type {
  Attributes,
  Character,
  InventoryEntry,
  ItemAction,
} from '@/shared/lib/character'
import { getItemImage } from '@/shared/lib/game-images'
import { BottomSheet } from '@/shared/ui/bottom-sheet'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { Button } from '@/shared/ui/button'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'

const attributeNames = {
  strength: 'Força',
  defense: 'Defesa',
  speed: 'Velocidade',
} satisfies Record<keyof Attributes, string>
const attributes = Object.keys(attributeNames) as (keyof Attributes)[]
const number = new Intl.NumberFormat('pt-BR')
const signed = new Intl.NumberFormat('pt-BR', { signDisplay: 'exceptZero' })

function QuantitySelector({
  value,
  max,
  onChange,
}: {
  value: number
  max: number
  onChange: (quantity: number) => void
}) {
  return (
    <Panel className="space-y-2 p-3">
      <Text as="h3" variant="label-mono" tone="primary">
        Quantidade para descarte
      </Text>
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Diminuir quantidade"
          disabled={value === 1}
          onClick={() => onChange(value - 1)}
        >
          −
        </Button>
        <output
          aria-label="Quantidade selecionada"
          className="min-w-8 text-center tabular-nums"
        >
          {number.format(value)}
        </output>
        <Button
          variant="outline"
          size="icon-lg"
          aria-label="Aumentar quantidade"
          disabled={value === max}
          onClick={() => onChange(value + 1)}
        >
          +
        </Button>
        <Text variant="body-sm">
          {number.format(max)} {max === 1 ? 'disponível' : 'disponíveis'}
        </Text>
      </div>
    </Panel>
  )
}

export interface ItemFeedback {
  message: string
  code: string
}

export function ItemDetailSheet({
  entry,
  player,
  onClose,
  onAction,
  pending,
  error,
}: {
  entry: InventoryEntry
  player: Character
  onClose: () => void
  onAction: (action: ItemAction, quantity?: number) => Promise<boolean>
  pending: ItemAction | null
  error: ItemFeedback | null
}) {
  const [selected, setSelected] = useState(1)
  const [confirmation, setConfirmation] = useState<{
    quantity: number
    revision: number
  } | null>(null)
  const confirm =
    confirmation?.revision === player.inventoryRevision
      ? confirmation.quantity
      : null
  const quantity = Math.min(selected, entry.quantity)
  const image = getItemImage(entry.image)
  const equipped = entry.equippedSlot !== null
  const consumable = entry.type === 'consumable'
  const type = consumable
    ? 'Consumível'
    : entry.type === 'weapon'
      ? 'Arma'
      : 'Armadura'
  const action = consumable ? 'use' : equipped ? 'unequip' : 'equip'
  const label = consumable ? 'Consumir' : equipped ? 'Desequipar' : 'Equipar'
  const fullHealth = player.currentHp >= player.maxHp
  const bagFull = equipped && !entry.projectedAttributes
  const projected = entry.projectedAttributes
  const changed = projected
    ? attributes.filter((key) => projected[key] !== player[key])
    : []

  async function discard(amount: number) {
    if (await onAction('discard', amount)) {
      setConfirmation(null)
      setSelected(1)
    }
  }

  async function runPrimary() {
    if ((await onAction(action)) && consumable) setSelected(quantity)
  }

  const feedback = error && (
    <Text as="p" role="alert" variant="body-sm">
      {error.message} {error.code}
    </Text>
  )

  return (
    <>
      <BottomSheet
        open
        title={entry.name}
        subtitle={equipped ? `${type} equipada` : type}
        onClose={onClose}
        dismissDisabled={pending !== null}
        icon={
          image && <img src={image} alt="" className="size-10 object-contain" />
        }
        footerRight={
          <>
            {!equipped && (
              <Button
                variant="outline"
                disabled={pending !== null}
                onClick={() =>
                  setConfirmation({
                    quantity,
                    revision: player.inventoryRevision,
                  })
                }
              >
                Descartar
              </Button>
            )}
            <Button
              variant="solid"
              disabled={
                pending !== null || (consumable && fullHealth) || bagFull
              }
              loading={pending === action}
              loadingLabel="Atualizando"
              onClick={() => void runPrimary()}
            >
              {label}
            </Button>
          </>
        }
      >
        <div className="space-y-3 p-4">
          <Text as="p">{entry.description}</Text>
          {consumable ? (
            <>
              <Panel className="space-y-1 p-3">
                <div className="flex justify-between gap-2">
                  <span>Vida</span>
                  <span>
                    {player.currentHp}/{player.maxHp}
                  </span>
                </div>
                {fullHealth ? (
                  <Text as="p" variant="body-sm">
                    Sua vida já está cheia.
                  </Text>
                ) : (
                  <div className="flex justify-between gap-2">
                    <span>Após o uso</span>
                    <span>
                      {Math.min(player.maxHp, player.currentHp + entry.healing)}
                      /{player.maxHp}
                    </span>
                  </div>
                )}
              </Panel>
              <QuantitySelector
                value={quantity}
                max={entry.quantity}
                onChange={setSelected}
              />
            </>
          ) : (
            <>
              <Panel className="space-y-2 p-3">
                <Text as="h3" variant="label-mono" tone="primary">
                  Bônus
                </Text>
                <dl>
                  {attributes
                    .filter((key) => entry.modifiers[key])
                    .map((key) => (
                      <div key={key} className="flex justify-between gap-2">
                        <dt>{attributeNames[key]}</dt>
                        <dd>{signed.format(entry.modifiers[key]!)}</dd>
                      </div>
                    ))}
                </dl>
              </Panel>
              {projected && changed.length > 0 && (
                <Panel className="space-y-2 p-3">
                  <Text as="h3" variant="label-mono" tone="primary">
                    {equipped ? 'Ao desequipar' : 'Ao equipar'}
                  </Text>
                  <dl>
                    {changed.map((key) => (
                      <div key={key} className="flex justify-between gap-2">
                        <dt>{attributeNames[key]}</dt>
                        <dd>
                          {number.format(player[key])} →{' '}
                          {number.format(projected[key])}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Panel>
              )}
              {bagFull && (
                <Text as="p" variant="body-sm">
                  Libere um espaço na mochila para desequipar.
                </Text>
              )}
            </>
          )}
          {confirm === null && feedback}
        </div>
      </BottomSheet>
      {confirm !== null && (
        <ConfirmationModal
          open
          title={confirm === 1 ? 'Descartar item?' : 'Descartar itens?'}
          danger
          cancelLabel="Cancelar"
          confirmLabel="Descartar"
          onCancel={() => setConfirmation(null)}
          onConfirm={() => void discard(confirm)}
          loading={pending === 'discard'}
          loadingLabel="Descartando"
        >
          <div className="space-y-2">
            <Text as="p">
              {entry.name} · {number.format(confirm)}{' '}
              {confirm === 1 ? 'unidade' : 'unidades'}
            </Text>
            <Text as="p" variant="body-sm">
              Esta ação é permanente.
            </Text>
            {feedback}
          </div>
        </ConfirmationModal>
      )}
    </>
  )
}
