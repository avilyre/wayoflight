import { useEffect, useRef } from 'react'
import { useNavigationType } from 'react-router'
import { Text } from '@/shared/ui/text'
import { city } from './city-content'

export function CityHeader({ label }: { label: string }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const navigationType = useNavigationType()

  useEffect(() => {
    if (navigationType !== 'POP')
      heading.current?.focus({ preventScroll: true })
  }, [navigationType])

  return (
    <header className="city-header space-y-1 pb-4">
      <Text variant="label-mono" tone="tertiary" className="tracking-widest">
        {label}
      </Text>
      <h1
        ref={heading}
        tabIndex={-1}
        className="font-[family-name:var(--font-display)] text-[length:var(--headline-lg-size)] leading-[var(--headline-lg-line)] font-bold focus:outline-none"
      >
        {city.name}
      </h1>
      <Text variant="body-sm" className="text-balance">
        {city.description}
      </Text>
    </header>
  )
}
