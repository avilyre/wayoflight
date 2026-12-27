import { ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLoaderData, useNavigationType } from 'react-router'
import { getGameImage } from '@/shared/lib/game-images'
import { RedesignSectionLabel } from '@/shared/redesign/redesign-section-label'
import { city } from '../city-content'
import type { OutdoorLocation } from '../locations/location-api'
import { LocationSheet } from '../locations/location-sheet'
import { LocationCardRedesign } from './location-card-redesign'
import '@/shared/redesign/redesign-tokens.css'

export function CityEntranceRedesign() {
  const { locations } = useLoaderData() as {
    locations: readonly OutdoorLocation[]
  }
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = locations.find(({ id }) => id === selectedId)
  const heading = useRef<HTMLHeadingElement>(null)
  const navigationType = useNavigationType()

  useEffect(() => {
    if (navigationType !== 'POP')
      heading.current?.focus({ preventScroll: true })
  }, [navigationType])

  return (
    <div
      data-city-entrance-scroll
      className="rd-page-canvas rd-entrance-scroll"
    >
      <div className="rd-entrance-content mx-auto w-full max-w-lg">
        <div
          aria-hidden="true"
          className="relative h-[11.75rem] w-full overflow-hidden sm:rounded-b-[var(--rd-card-radius)]"
        >
          <img
            src={getGameImage('city', 'entrance')}
            alt=""
            className="size-full object-cover object-[center_42%]"
          />
          <div className="rd-hero-fade pointer-events-none absolute inset-0" />
        </div>

        <div className="relative z-10 -mt-6 flex flex-col gap-4 pr-[max(1.25rem,env(safe-area-inset-right))] pl-[max(1.25rem,env(safe-area-inset-left))]">
          <header className="space-y-1">
            <RedesignSectionLabel>Localização</RedesignSectionLabel>
            <h1
              ref={heading}
              tabIndex={-1}
              className="font-[family-name:var(--font-display)] text-[1.625rem] leading-[1.15] font-bold tracking-[0.02em] text-[var(--rd-text-heading)] uppercase focus:outline-none min-[375px]:text-[1.75rem]"
            >
              {city.name}
            </h1>
            <p className="text-[0.875rem] leading-[1.42] text-balance text-[var(--rd-text-secondary)] min-[375px]:text-[0.9375rem]">
              {city.description}
            </p>
          </header>

          <Link
            to="/game/city"
            className="rd-cta-pill group flex min-h-[4.375rem] w-full items-center gap-3.5 rounded-full border border-[var(--rd-border-strong)] px-5 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--rd-ring)]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--rd-canvas-solid)]"
          >
            <img
              src={getGameImage('interface', 'door')}
              alt=""
              className="size-10 shrink-0 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]"
            />
            <span
              aria-hidden="true"
              className="h-8 w-px shrink-0 bg-[var(--rd-divider)]"
            />
            <span className="min-w-0 flex-1">
              <span className="block font-[family-name:var(--font-display)] text-[1.1875rem] leading-tight font-bold tracking-[0.04em] text-[var(--rd-text-heading)] uppercase">
                Entrar
              </span>{' '}
              <span className="mt-0.5 block text-[0.84375rem] leading-snug text-[var(--rd-text-secondary)]">
                Entrada principal da cidade
              </span>
            </span>
            <ChevronRight
              aria-hidden="true"
              className="size-5.5 shrink-0 text-[var(--rd-text-heading)] transition-transform motion-safe:group-hover:translate-x-0.5"
              strokeWidth={2}
            />
          </Link>

          <section aria-labelledby="outskirts-heading" className="pt-0.5">
            <RedesignSectionLabel
              as="h2"
              id="outskirts-heading"
              className="mb-3.5"
            >
              Arredores
            </RedesignSectionLabel>
            <div className="grid grid-cols-1 gap-3.5 min-[360px]:grid-cols-2">
              {locations.map((location) => (
                <LocationCardRedesign
                  key={location.id}
                  onClick={() => setSelectedId(location.id)}
                  title={location.name}
                  image={location.image}
                  description={location.description}
                />
              ))}
            </div>
          </section>
        </div>
      </div>

      {selected && (
        <LocationSheet
          key={selected.id}
          location={selected}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  )
}
