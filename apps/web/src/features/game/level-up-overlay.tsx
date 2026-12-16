import { ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import type { Character } from '@/shared/lib/character'
import { numberFormatter } from '@/shared/lib/number-format'
import { Text } from '@/shared/ui/text'

export function LevelUpOverlay({
  before,
  after,
  onClose,
}: {
  before: Character
  after: Character
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const description = useId()
  const changes = [
    ['maxHp', 'Vida máxima'],
    ['strength', 'Força'],
    ['defense', 'Defesa'],
    ['speed', 'Velocidade'],
  ] as const

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    return () => {
      element.close()
      const dialogs = [...document.querySelectorAll('dialog[open]')]
      const parent = dialogs.at(-1)
      if (parent && !parent.contains(document.activeElement))
        parent.querySelector<HTMLElement>('header button')?.focus()
      else if (!parent && document.activeElement === document.body)
        document
          .querySelector<HTMLElement>('[aria-label="Painel do jogador"] button')
          ?.focus()
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      aria-describedby={description}
      className="level-up-overlay fixed inset-0 m-auto w-[calc(100%-2.5rem)] max-w-sm bg-transparent text-[var(--text-primary)]"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={onClose}
    >
      <div id={description} className="px-5 py-4 text-center">
        <Text as="span" variant="label-mono" tone="tertiary" className="block">
          Atualização
        </Text>
        <Text
          as="h2"
          id={title}
          variant="headline-md"
          tone="secondary"
          className="block"
        >
          Novo nível
        </Text>
        <span className="mt-3 block font-[family-name:var(--font-display)] text-7xl leading-none font-extrabold tabular-nums">
          {after.level}
        </span>
        <span
          className="mt-4 block space-y-1 text-left"
          aria-label="Atributos alterados ao subir de nível"
        >
          {changes
            .filter(([key]) => before[key] !== after[key])
            .map(([key, label]) => (
              <span
                key={key}
                className="flex justify-between gap-3 text-sm tabular-nums"
              >
                <span>{label}</span>
                <span className="flex items-center gap-1">
                  {numberFormatter.format(before[key])}
                  <ChevronRight
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <strong className="text-[var(--success)]">
                    {numberFormatter.format(after[key])}
                  </strong>{' '}
                  <span className="text-[var(--success)]">
                    (+{numberFormatter.format(after[key] - before[key])})
                  </span>
                </span>
              </span>
            ))}
        </span>
      </div>
      <button
        type="button"
        className="absolute inset-0 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-[var(--gold-primary)]"
        aria-label="Fechar feedback de nível"
      />
    </dialog>
  )
}
