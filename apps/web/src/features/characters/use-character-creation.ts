import { useRef, useState, type FormEvent } from 'react'
import { useNavigate, useRevalidator } from 'react-router'
import { toast } from 'sonner'
import {
  CharacterError,
  getCharacter,
  saveCharacter,
  showCharacterError,
  suggestName,
  type CreationConfig,
} from './character-api'

const menu = '/character-selection'

function nameError(name: string) {
  if (name.length < 3 || name.length > 20)
    return 'O nome deve ter entre 3 e 20 letras.'
  if (/[^A-Za-z]/.test(name)) return 'Use apenas letras sem acentos ou espaços.'
  return ''
}

export function useCharacterCreation(config: CreationConfig) {
  const navigate = useNavigate()
  const { revalidate } = useRevalidator()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [suggesting, setSuggesting] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [currentId, setCurrentId] = useState(config.currentCharacterId)
  const inputRef = useRef<HTMLInputElement>(null)
  const activeSave = useRef(false)
  const activeSuggestion = useRef(false)
  const editVersion = useRef(0)
  const lastSuggestion = useRef('')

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
      toast.success('Personagem criado com sucesso!')
      await navigate('/game/entrance', { replace: true })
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
      if (focusName) requestAnimationFrame(() => inputRef.current?.focus())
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
      inputRef.current?.focus()
      return
    }
    if (currentId) setConfirming(true)
    else void save()
  }

  function goBack() {
    editVersion.current++
    void navigate(menu)
  }

  return {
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
    cancelConfirmation: () => setConfirming(false),
  }
}
