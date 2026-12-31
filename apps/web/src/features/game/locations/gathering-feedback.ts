import { toast } from 'sonner'
import { GatheringError } from './gathering-api'

const messages: Record<string, string> = {
  'AUTH-06': 'Sessão expirada. Entre novamente.',
  'AUTH-10': 'Solicitação não autorizada.',
  'INV-01': 'Quantidade inválida.',
  'INV-03': 'O inventário mudou. Confira os itens e tente novamente.',
  'INV-08': 'A mochila está cheia.',
  'INV-09': 'Não foi possível atualizar o inventário.',
  'INV-13': 'Ação indisponível durante a batalha.',
  'GAT-01': 'Solicitação de coleta inválida.',
  'GAT-02': 'Localidade não encontrada.',
  'GAT-03': 'Este recurso não está disponível nesta localidade.',
  'GAT-04': 'Seu nível é insuficiente para coletar este recurso.',
  'GAT-05': 'Esta coleta não está mais ativa.',
  'GAT-06': 'O tempo de coleta ainda não terminou.',
  'GAT-07': 'O progresso da coleta foi alterado. Tente novamente.',
  'GAT-08': 'Não foi possível concluir a coleta.',
  'GAT-10': 'O local mudou ou já existe uma coleta em andamento.',
  'GAT-09': 'Não foi possível conectar ao servidor.',
}

export function showGatheringError(error: unknown) {
  const code = error instanceof GatheringError ? error.code : 'GAT-08'
  toast.error(messages[code] ?? messages['GAT-08'], {
    description: code,
    id: code,
    toasterId: 'gathering',
  })
  return code
}
