import {
  CharacterError,
  characterErrorFeedback,
  getCharacter,
  showCharacterError,
} from './character-api'

const inventoryRefreshCodes = new Set(['INV-03', 'INV-08', 'INV-09', 'CHAR-10'])

export async function recoverInventory(
  error: unknown,
  characterId: string,
  {
    onSessionExpired,
    onCharacterChanged,
  }: {
    onSessionExpired: () => void
    onCharacterChanged: () => void
  },
  { silent = false } = {},
) {
  const feedback = characterErrorFeedback(error, 'INV-09')
  if (!silent && feedback.code !== 'INV-08') showCharacterError(error, 'INV-09')
  if (feedback.code === 'AUTH-06') {
    onSessionExpired()
  } else if (inventoryRefreshCodes.has(feedback.code)) {
    try {
      const current = await getCharacter()
      if (current.character?.id !== characterId) onCharacterChanged()
      return { feedback, ...current }
    } catch (refreshError) {
      if (
        refreshError instanceof CharacterError &&
        refreshError.code === 'AUTH-06'
      )
        onSessionExpired()
    }
  }
  return { feedback }
}
