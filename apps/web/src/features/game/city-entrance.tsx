import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link, useLoaderData } from 'react-router'
import { getGameImage } from '@/shared/lib/game-images'
import { SectionLabel } from '@/shared/ui/section-label'
import { city } from './city-content'
import { CityView } from './city-view'
import { LocationCard } from './location-card'
import type { OutdoorLocation } from './locations/location-api'
import { LocationSheet } from './locations/location-sheet'

export function CityEntrance() {
  const { locations } = useLoaderData() as {
    locations: readonly OutdoorLocation[]
  }
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = locations.find(({ id }) => id === selectedId)

  return (
    <CityView
      area="entrance"
      heroClassName="h-[11.75rem]"
      bodyClassName="-mt-6 gap-4"
      headerClassName="space-y-1"
      eyebrow={<SectionLabel>Localização</SectionLabel>}
      title={city.name}
      description={
        <p className="text-[0.875rem] leading-[1.42] text-balance text-[var(--text-secondary)] min-[375px]:text-[0.9375rem]">
          {city.description}
        </p>
      }
      overlay={
        selected && (
          <LocationSheet
            key={selected.id}
            location={selected}
            onClose={() => setSelectedId(null)}
          />
        )
      }
    >
      <Link
        to="/game/city"
        className="cta-pill group flex min-h-[4.375rem] w-full items-center gap-3.5 rounded-full border border-[var(--border-strong)] px-5 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
      >
        <img
          src={getGameImage('interface', 'door')}
          alt=""
          className="size-10 shrink-0 object-contain drop-shadow-[var(--icon-shadow)]"
        />
        <span
          aria-hidden="true"
          className="h-8 w-px shrink-0 bg-[var(--divider)]"
        />
        <span className="min-w-0 flex-1">
          <span className="block font-[family-name:var(--font-display)] text-[1.1875rem] leading-tight font-bold tracking-[0.04em] text-[var(--text-heading)] uppercase">
            Entrar
          </span>{' '}
          <span className="mt-0.5 block text-[0.84375rem] leading-snug text-[var(--text-secondary)]">
            Entrada principal da cidade
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-5.5 shrink-0 text-[var(--text-heading)] transition-transform motion-safe:group-hover:translate-x-0.5"
          strokeWidth={2}
        />
      </Link>

      <section aria-labelledby="outskirts-heading" className="pt-0.5">
        <SectionLabel as="h2" id="outskirts-heading" className="mb-3.5">
          Arredores
        </SectionLabel>
        <div className="grid grid-cols-1 gap-3.5 min-[360px]:grid-cols-2">
          {locations.map((location) => (
            <LocationCard
              key={location.id}
              onClick={() => setSelectedId(location.id)}
              title={location.name}
              image={location.image}
              description={location.description}
            />
          ))}
        </div>
      </section>
    </CityView>
  )
}
