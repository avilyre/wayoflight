import { Text } from '@/shared/ui/text'

export function ActivityHint({ children }: { children: string }) {
  return (
    <Text
      as="p"
      variant="body-sm"
      tone="secondary"
      className="mb-1.5 text-center text-balance"
    >
      {children}
    </Text>
  )
}
