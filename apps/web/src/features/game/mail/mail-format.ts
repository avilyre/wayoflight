const dayMs = 24 * 60 * 60 * 1000

export function formatMailExpiration(expiresAt: string, now = Date.now()) {
  const remainingMs = Date.parse(expiresAt) - now
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return 'Expira hoje'
  const days = Math.ceil(remainingMs / dayMs)
  if (days <= 1) return 'Expira em 1 dia'
  return `Expira em ${days} dias`
}
