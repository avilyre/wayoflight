import type { ReactNode } from 'react'
import { Text } from '@/shared/ui/text'

export function DetailDescription({ children }: { children: ReactNode }) {
  return (
    <Text as="p" variant="body-sm" tone="tertiary">
      {children}
    </Text>
  )
}
