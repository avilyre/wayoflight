import type { AcquiredItem } from './acquired-item'

export function consolidateAcquiredItems(items: readonly AcquiredItem[]) {
  const result: AcquiredItem[] = []
  const stacks = new Map<string, AcquiredItem>()

  for (const item of items) {
    if (!Number.isSafeInteger(item.quantity) || item.quantity <= 0) continue

    const stack = item.stackable ? stacks.get(item.itemId) : undefined
    if (stack) {
      stack.quantity += item.quantity
    } else {
      const entry = { ...item }
      result.push(entry)
      if (item.stackable) stacks.set(item.itemId, entry)
    }
  }

  return result
}
