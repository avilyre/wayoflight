export function formatGold(value: number): string {
  const amount = Math.max(0, Math.floor(value))
  if (amount < 1_000) return String(amount)
  if (amount < 1_000_000) {
    const tenths = Math.floor(amount / 100)
    const whole = Math.floor(tenths / 10)
    const decimal = tenths % 10
    return decimal === 0 ? `${whole}k` : `${whole},${decimal}k`
  }
  const tenths = Math.floor(amount / 100_000)
  const whole = Math.floor(tenths / 10)
  const decimal = tenths % 10
  return decimal === 0 ? `${whole}M` : `${whole},${decimal}M`
}
