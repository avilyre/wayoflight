import { Dices } from 'lucide-react'
import { useLoaderData } from 'react-router'
import { PageLayout } from '@/shared/layouts/page-layout'
import { Button } from '@/shared/ui/button'
import { ConfirmationModal } from '@/shared/ui/confirmation-modal'
import { Input } from '@/shared/ui/input'
import { PageHeader } from '@/shared/ui/page-header'
import type { CreationConfig } from './character-api'
import { CharacterPreview } from './character-preview'
import { useCharacterCreation } from './use-character-creation'

export function CharacterCreation() {
  const config = useLoaderData() as CreationConfig
  const {
    name,
    error,
    confirming,
    saving,
    suggesting,
    recovering,
    inputRef,
    updateName,
    roll,
    save,
    submit,
    goBack,
    cancelConfirmation,
  } = useCharacterCreation(config)

  return (
    <PageLayout
      title="Novo personagem"
      header={<PageHeader disabled={saving} onBack={goBack} />}
      compact
    >
      <CharacterPreview modelId={config.modelId} />
      <form className="space-y-3" noValidate onSubmit={submit}>
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <Input
              id="character-name"
              ref={inputRef}
              aria-label="Nome do personagem"
              placeholder="Nome do personagem"
              className="min-w-0 rounded-full aria-invalid:border-[var(--error-border)]"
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
              className="text-sm text-[var(--error-text)]"
            >
              {error}
            </p>
          )}
        </div>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={suggesting}
          loading={saving && !confirming}
          loadingLabel="Criando personagem"
        >
          Criar personagem
        </Button>
      </form>
      <ConfirmationModal
        open={confirming}
        title="Substituir personagem?"
        confirmLabel="Substituir"
        cancelLabel="Cancelar"
        loading={saving}
        loadingLabel="Substituindo personagem"
        onConfirm={() => void save()}
        onCancel={cancelConfirmation}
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
