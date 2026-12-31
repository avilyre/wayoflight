import { useFeedbackActivity } from '../feedback/game-feedback'
import { useEffect, useId, useRef, useState } from 'react'
import { resolveGameImage } from '@/shared/lib/game-images'
import { Button } from '@/shared/ui/button'
import { Panel } from '@/shared/ui/panel'
import { QuantitySlider } from '@/shared/ui/quantity-slider'
import { Text } from '@/shared/ui/text'
import type { LocationResource } from './location-api'
import { useResourceCollection } from './use-resource-collection'

const radius = 74
const circumference = 2 * Math.PI * radius

export function ResourceCollectionModal({
  locationId,
  areaId,
  explorationRevision,
  resource,
  trigger,
  onClose,
}: {
  locationId: string
  areaId: string
  explorationRevision: number
  resource: LocationResource
  trigger: HTMLButtonElement
  onClose: () => void
}) {
  useFeedbackActivity()
  const dialog = useRef<HTMLDialogElement>(null)
  const outside = useRef(false)
  const title = useId()
  const slider = useId()
  const [quantity, setQuantity] = useState(1)
  function close() {
    dialog.current?.close()
    trigger.focus()
    onClose()
  }

  const collection = useResourceCollection(
    locationId,
    areaId,
    explorationRevision,
    resource.id,
    close,
    trigger,
  )
  const busy = collection.status !== 'idle'
  const canStop =
    collection.status === 'collecting' || collection.status === 'starting'

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => {
      element?.close()
      if (trigger.isConnected) trigger.focus()
    }
  }, [trigger])

  function dismiss() {
    if (canStop) collection.stop()
    else if (!busy) close()
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-[var(--rounded-xl)] border border-[var(--border)] bg-[var(--panel-background)] text-[var(--text-primary)] shadow-[var(--shadow-elevated)] backdrop:bg-[var(--bottom-sheet-overlay)]"
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
      onPointerDown={(event) => {
        outside.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (outside.current && event.target === event.currentTarget) dismiss()
        outside.current = false
      }}
    >
      <div className="space-y-5 px-5 pt-5 pb-6">
        <div className="space-y-1 text-center">
          <Text as="p" variant="label-mono" tone="secondary">
            Coleta
          </Text>
          <Text as="h2" id={title} variant="headline-md">
            {resource.name}
          </Text>
        </div>
        <div className="flex justify-center py-2">
          <div className="relative size-44">
            <svg
              className="absolute inset-0 size-full -rotate-90"
              viewBox="0 0 176 176"
              aria-hidden="true"
            >
              <circle
                cx="88"
                cy="88"
                r={radius}
                fill="none"
                stroke="var(--panel-background-alt)"
                strokeWidth="5"
              />
              <circle
                cx="88"
                cy="88"
                r={radius}
                fill="none"
                stroke="var(--gold-primary)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - collection.progress)}
              />
            </svg>
            <Panel
              variant="muted"
              className="absolute inset-6 flex items-center justify-center rounded-full p-3"
            >
              <img
                src={resolveGameImage(resource.image)}
                alt=""
                className="size-16 object-contain"
              />
            </Panel>
            <output
              aria-label="Unidades coletadas"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 -translate-y-[calc(50%-12px)] rounded-full border border-[var(--border)] bg-[var(--panel-background)] px-2.5 py-1"
            >
              <Text variant="label-mono" className="text-sm">
                {collection.count}
              </Text>
            </output>
          </div>
        </div>
        <QuantitySlider
          id={slider}
          value={quantity}
          max={10}
          onChange={setQuantity}
          disabled={busy}
          ariaLabel="Quantidade de coletas"
        />
        <div className="flex justify-center">
          {busy ? (
            <Button
              variant="outline"
              loading={collection.status === 'stopping'}
              loadingLabel="Parando"
              onClick={collection.stop}
            >
              Parar
            </Button>
          ) : (
            <Button
              data-feedback-focus
              onClick={() => void collection.start(quantity)}
            >
              Coletar
            </Button>
          )}
        </div>
      </div>
    </dialog>
  )
}
