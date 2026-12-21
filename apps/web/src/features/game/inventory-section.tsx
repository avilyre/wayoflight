import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Panel } from '@/shared/ui/panel'
import { Text } from '@/shared/ui/text'

export function InventorySection({
  title,
  defaultOpen = false,
  children,
}: {
  title: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const contentId = useId()

  return (
    <Panel padded={false}>
      <Text as="h3" variant="label-mono" tone="primary">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((current) => !current)}
          className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-[var(--rounded-lg)] p-3 text-left uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
        >
          {title}
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-[var(--text-secondary)] transition-transform group-aria-expanded:rotate-180 motion-reduce:transition-none"
          />
        </button>
      </Text>
      <div id={contentId} hidden={!open} className="px-3 pb-3">
        {children}
      </div>
    </Panel>
  )
}
