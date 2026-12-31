import type { ComponentProps } from 'react'
import { Tabs as Primitive } from 'radix-ui'
import { cn } from '@/shared/lib/cn'
import { Button } from './button'

function TabsList({
  className,
  ...props
}: ComponentProps<typeof Primitive.List>) {
  return (
    <Primitive.List
      {...props}
      className={cn(
        'flex min-w-0 gap-2 overflow-x-auto [justify-content:safe_center] overscroll-x-contain rounded-full bg-[var(--panel-background-alt)] p-2 [scrollbar-width:none]',
        className,
      )}
    />
  )
}

function TabsTrigger({
  children,
  ...props
}: ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      {...props}
      asChild
      onFocus={(event) => {
        props.onFocus?.(event)
        event.currentTarget.scrollIntoView?.({
          block: 'nearest',
          inline: 'nearest',
        })
      }}
    >
      <Button
        variant="outline"
        className="basis-[calc((100%-2*0.5rem)/2.25)] grow shrink-0 overflow-hidden data-[state=active]:border-transparent data-[state=active]:bg-[var(--button-background)] data-[state=active]:text-[var(--button-foreground)] data-[state=active]:hover:bg-[var(--button-background-hover)]"
      >
        <span className="truncate">{children}</span>
      </Button>
    </Primitive.Trigger>
  )
}

function TabsContent({
  asChild,
  children,
  className,
  ...props
}: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Content
      {...props}
      asChild={asChild}
      className={cn('tabs-panel', asChild && 'tabs-panel-as-child', className)}
    >
      {asChild ? children : <div className="content-enter">{children}</div>}
    </Primitive.Content>
  )
}

export const Tabs = {
  Root: Primitive.Root,
  List: TabsList,
  Trigger: TabsTrigger,
  Content: TabsContent,
}
