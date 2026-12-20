import { numberFormatter } from './number-format'

export function formatItemLabel(
  {
    name,
    quantity,
    stackable,
  }: { name: string; quantity: number; stackable: boolean },
  marker: '×' | 'x' = '×',
) {
  return stackable
    ? `${name} ${marker}${numberFormatter.format(quantity)}`
    : name
}
