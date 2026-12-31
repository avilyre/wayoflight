import { useEffect, useRef, type ReactNode } from 'react'
import { useNavigationType } from 'react-router'
import { cn } from '@/shared/lib/cn'
import { getGameImage } from '@/shared/lib/game-images'

export function CityView({
  area,
  heroClassName,
  bodyClassName,
  title,
  eyebrow,
  description,
  headerClassName,
  children,
  overlay,
}: {
  area: 'entrance' | 'interior'
  heroClassName: string
  bodyClassName: string
  title: string
  eyebrow?: ReactNode
  description?: ReactNode
  headerClassName?: string
  children: ReactNode
  overlay?: ReactNode
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const navigationType = useNavigationType()

  useEffect(() => {
    if (navigationType !== 'POP')
      heading.current?.focus({ preventScroll: true })
  }, [navigationType])

  return (
    <div
      data-city-entrance-scroll={area === 'entrance' ? '' : undefined}
      data-city-interior-scroll={area === 'interior' ? '' : undefined}
      className="city-scroll"
    >
      <div className="content-enter mx-auto w-full max-w-lg">
        <div
          aria-hidden="true"
          className={cn(
            'relative w-full overflow-hidden sm:rounded-b-[var(--card-radius)]',
            heroClassName,
          )}
        >
          <img
            src={getGameImage('city', 'entrance')}
            alt=""
            className="size-full object-cover object-[center_42%]"
          />
          <div className="hero-fade pointer-events-none absolute inset-0" />
        </div>

        <div
          className={cn(
            'relative z-10 flex flex-col pr-[max(1.25rem,env(safe-area-inset-right))] pl-[max(1.25rem,env(safe-area-inset-left))]',
            bodyClassName,
          )}
        >
          <header className={headerClassName}>
            {eyebrow}
            <h1
              ref={heading}
              tabIndex={-1}
              className="font-[family-name:var(--font-display)] text-[1.625rem] leading-[1.15] font-bold tracking-[0.02em] text-[var(--text-heading)] uppercase focus:outline-none min-[375px]:text-[1.75rem]"
            >
              {title}
            </h1>
            {description}
          </header>
          {children}
        </div>
      </div>

      {overlay}
    </div>
  )
}
