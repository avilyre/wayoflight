import { expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import { GatheringError } from './gathering-api'
import { showGatheringError } from './gathering-feedback'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

it.each([
  ['INV-08', 'A mochila está cheia.'],
  ['GAT-03', 'Este recurso não está disponível nesta localidade.'],
  ['GAT-09', 'Não foi possível conectar ao servidor.'],
])('shows %s with a message and the domain code', (code, message) => {
  showGatheringError(new GatheringError(code))
  expect(toast.error).toHaveBeenLastCalledWith(
    message,
    expect.objectContaining({ description: code }),
  )
})
