import { BowArrow, Dices, Sword, User, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  useLoaderData,
  useLocation,
  useNavigate,
  useRevalidator,
} from 'react-router'
import { toast } from 'sonner'
import { PageLayout } from '@/shared/layouts/page-layout'
import { cn } from '@/shared/lib/cn'
import type { Family } from '@/shared/lib/mastery'
import { Button } from '@/shared/ui/button'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { Input } from '@/shared/ui/input'
import { PageHeader } from '@/shared/ui/page-header'
import { Panel } from '@/shared/ui/panel'
import { Separator } from '@/shared/ui/separator'
import { Text } from '@/shared/ui/text'
import {
  CharacterError,
  getCharacter,
  saveCharacter,
  showCharacterError,
  suggestName,
  type CreationConfig,
} from './character-api'
import { CharacterBody, CharacterPreviewRing } from './character-visuals'
import { CharacterPortrait } from '@/shared/ui/character-portrait'

const firstStep = '/character-creation'
const detailsStep = `${firstStep}/details`
const menu = '/character-selection'

type PreviewAppearance = 'base' | Family

const previewOptions: ReadonlyArray<{
  id: PreviewAppearance
  label: string
  caption: string
  icon: LucideIcon
  arcOffset: string
  weaponFamily?: Family
}> = [
  {
    id: 'base',
    label: 'Padrão',
    caption: 'Visual padrão (sem arma)',
    icon: User,
    arcOffset: '-translate-x-2 min-[375px]:-translate-x-3',
  },
  {
    id: 'sword',
    label: 'Espada',
    caption: 'Visual ao equipar: Espada',
    icon: Sword,
    arcOffset: 'translate-x-0',
    weaponFamily: 'sword',
  },
  {
    id: 'bow',
    label: 'Arco',
    caption: 'Visual ao equipar: Arco',
    icon: BowArrow,
    arcOffset: '-translate-x-2 min-[375px]:-translate-x-3',
    weaponFamily: 'bow',
  },
]

function CharacterPreviewStep({
  modelId,
  onAdvance,
}: {
  modelId: string
  onAdvance: () => void
}) {
  const [selected, setSelected] = useState<PreviewAppearance>('base')
  const current =
    previewOptions.find((option) => option.id === selected) ??
    previewOptions[0]!

  return (
    <>
      <div className="relative isolate py-2">
        <CharacterPreviewRing className="absolute left-[44%] top-1/2 w-[min(94%,21.5rem)] -translate-x-1/2 -translate-y-1/2 min-[375px]:left-[45%]" />
        <CharacterBody
          modelId={modelId}
          weaponFamily={current.weaponFamily}
          className="-translate-x-[6%] min-[375px]:-translate-x-[5%]"
        />
        <div
          role="group"
          aria-label="Prévia do visual por arma"
          className="absolute right-0 top-1/2 z-10 flex -translate-y-1/2 flex-col items-end gap-3.5 min-[375px]:gap-4"
        >
          {previewOptions.map((option) => {
            const active = option.id === current.id
            const Icon = option.icon
            return (
              <div
                key={option.id}
                className={cn(
                  'relative isolate flex items-center justify-end',
                  option.arcOffset,
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    data-preview-pill
                    className="pointer-events-none absolute right-[calc(100%-1rem)] z-0 flex h-8 items-center whitespace-nowrap rounded-l-full border border-r-0 border-[var(--gold-primary)]/80 bg-gradient-to-r from-[var(--button-background)] to-[var(--bronze-deep)] pl-3.5 pr-5 font-[family-name:var(--font-display)] text-xs font-semibold tracking-[0.08em] text-[var(--button-foreground)] uppercase shadow-[var(--shadow-soft)] min-[375px]:h-9 min-[375px]:pl-4 min-[375px]:pr-6"
                  >
                    {option.label}
                  </span>
                )}
                <Button
                  type="button"
                  size="icon-lg"
                  variant={active ? 'solid' : 'outline'}
                  aria-pressed={active}
                  onClick={() => setSelected(option.id)}
                  className={cn(
                    'z-10 cursor-pointer rounded-full p-0 transition-[transform,box-shadow,background-color,border-color] duration-200 motion-reduce:transition-none',
                    active
                      ? 'size-[3.75rem] border-[var(--gold-light)]/85 shadow-[var(--shadow-ornament)] ring-1 ring-[var(--gold-primary)]/40 min-[375px]:size-16'
                      : 'size-14 flex-col gap-0.5 border-[var(--bronze-highlight)]/75 bg-[var(--panel-background)]/90 text-[var(--text-primary)] shadow-[var(--shadow-soft)] hover:border-[var(--gold-primary)] hover:bg-[var(--panel-background-alt)] min-[375px]:size-[3.75rem]',
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={
                      active
                        ? 'size-6 stroke-[1.75]'
                        : 'size-4 shrink-0 stroke-[1.75]'
                    }
                  />
                  {active ? (
                    <span className="sr-only">{option.label}</span>
                  ) : (
                    <span className="text-[0.625rem] leading-none font-semibold tracking-[0.06em] uppercase">
                      {option.label}
                    </span>
                  )}
                </Button>
              </div>
            )
          })}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Separator className="min-w-0 flex-1 bg-[var(--gold-dark)]/50" />
        <Text
          as="p"
          variant="body-sm"
          tone="secondary"
          className="shrink-0 text-center"
        >
          {current.caption}
        </Text>
        <Separator className="min-w-0 flex-1 bg-[var(--gold-dark)]/50" />
      </div>
      <Button type="button" size="lg" className="w-full" onClick={onAdvance}>
        Avançar
      </Button>
    </>
  )
}

function nameError(name: string) {
  if (name.length < 3 || name.length > 20)
    return 'O nome deve ter entre 3 e 20 letras.'
  if (/[^A-Za-z]/.test(name)) return 'Use apenas letras sem acentos ou espaços.'
  return ''
}

export function CharacterCreation() {
  const config = useLoaderData() as CreationConfig
  const location = useLocation()
  const navigate = useNavigate()
  const { revalidate } = useRevalidator()
  const [advanced, setAdvanced] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [currentId, setCurrentId] = useState(config.currentCharacterId)
  const input = useRef<HTMLInputElement>(null)
  const activeSave = useRef(false)
  const activeSuggestion = useRef(false)
  const editVersion = useRef(0)
  const lastSuggestion = useRef('')
  const details = location.pathname === detailsStep && advanced

  useEffect(() => {
    if (!advanced && location.pathname === detailsStep)
      void navigate(firstStep, { replace: true })
  }, [advanced, location.pathname, navigate])

  function updateName(value: string) {
    editVersion.current++
    setName(value)
    setError('')
  }

  function handleError(cause: unknown, fallback: string) {
    if (cause instanceof CharacterError && cause.code === 'AUTH-06')
      void revalidate()
    else showCharacterError(cause, fallback)
  }

  async function roll() {
    if (activeSuggestion.current) return
    activeSuggestion.current = true
    setSuggesting(true)
    const version = editVersion.current
    try {
      const suggestion = await suggestName(lastSuggestion.current || name)
      if (version === editVersion.current) {
        lastSuggestion.current = suggestion.name
        updateName(suggestion.name)
      }
    } catch (cause) {
      handleError(cause, 'CHAR-07')
    } finally {
      activeSuggestion.current = false
      setSuggesting(false)
    }
  }

  async function finish() {
    toast.success('Personagem criado com sucesso!')
    await navigate('/game/entrance', { replace: true })
  }

  async function refreshCurrent() {
    try {
      const { character } = await getCharacter()
      setCurrentId(character?.id ?? null)
      setRecovering(false)
    } catch (cause) {
      setRecovering(true)
      handleError(cause, 'CHAR-05')
    }
  }

  async function save() {
    if (activeSave.current) return
    activeSave.current = true
    setSaving(true)
    let focusName = false
    try {
      await saveCharacter(name, config.modelId, currentId)
      await finish()
    } catch (cause) {
      setConfirming(false)
      if (
        cause instanceof CharacterError &&
        (cause.code === 'CHAR-02' || cause.code === 'CHAR-01')
      ) {
        setError(
          cause.code === 'CHAR-02'
            ? 'Este nome já está em uso.'
            : nameError(name),
        )
        focusName = true
      } else {
        handleError(cause, 'CHAR-06')
        if (
          cause instanceof CharacterError &&
          ['CHAR-04', 'CHAR-10', 'CHAR-06'].includes(cause.code)
        ) {
          await refreshCurrent()
        }
      }
    } finally {
      activeSave.current = false
      setSaving(false)
      if (focusName) requestAnimationFrame(() => input.current?.focus())
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (activeSave.current || activeSuggestion.current) return
    if (recovering) {
      void refreshCurrent()
      return
    }
    const invalid = nameError(name)
    setError(invalid)
    if (invalid) {
      input.current?.focus()
      return
    }
    if (currentId) setConfirming(true)
    else void save()
  }

  return (
    <PageLayout
      title={details ? 'Nome e atributos' : 'Novo personagem'}
      header={
        <PageHeader
          disabled={saving}
          onBack={() => {
            editVersion.current++
            void navigate(details ? firstStep : menu)
          }}
        />
      }
      compact
      visuallyHideTitle={details}
    >
      {details ? (
        <form className="space-y-4" noValidate onSubmit={submit}>
          <CharacterPortrait
            modelId={config.modelId}
            className="mx-auto size-32"
          />
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <Input
                id="character-name"
                ref={input}
                aria-label="Nome do personagem"
                placeholder="Nome do personagem"
                className="min-w-0 rounded-full aria-invalid:border-[#e39083]"
                value={name}
                onChange={(event) => updateName(event.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'character-name-error' : undefined}
                disabled={saving || recovering}
              />
              <Button
                type="button"
                variant="outline"
                size="icon-lg"
                className="size-11"
                aria-label="Gerar nome aleatório"
                loading={suggesting}
                loadingLabel="Gerando nome"
                onClick={() => void roll()}
                disabled={saving || recovering}
              >
                <Dices aria-hidden="true" />
              </Button>
            </div>
            {error && (
              <p
                id="character-name-error"
                role="alert"
                className="text-sm text-red-300"
              >
                {error}
              </p>
            )}
          </div>
          <Panel variant="subtle">
            <h2 className="mb-2 font-semibold">Atributos iniciais</h2>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {(
                [
                  ['Força', config.initialAttributes.strength],
                  ['Defesa', config.initialAttributes.defense],
                  ['Velocidade', config.initialAttributes.speed],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex justify-between gap-2">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={suggesting}
            loading={saving && !confirming}
            loadingLabel="Criando personagem"
          >
            {recovering ? 'Atualizar personagem' : 'Criar personagem'}
          </Button>
        </form>
      ) : (
        <CharacterPreviewStep
          modelId={config.modelId}
          onAdvance={() => {
            setAdvanced(true)
            void navigate(detailsStep)
          }}
        />
      )}
      <ConfirmationModal
        open={confirming}
        title="Substituir personagem?"
        confirmLabel="Substituir"
        cancelLabel="Cancelar"
        loading={saving}
        loadingLabel="Substituindo personagem"
        onConfirm={() => void save()}
        onCancel={() => setConfirming(false)}
      >
        <p>
          Você já possui um personagem. Ao criar um novo, o personagem atual e
          todo o seu progresso serão apagados permanentemente. Esta ação não
          poderá ser desfeita.
        </p>
      </ConfirmationModal>
    </PageLayout>
  )
}
