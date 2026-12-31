import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { getItemImage } from '@/shared/lib/game-images'
import { Button } from '@/shared/ui/button'
import type { CraftRecipe } from './crafting-api'

const PAGE_SIZE = 3

function chunkRecipes(recipes: readonly CraftRecipe[]) {
  const pages: CraftRecipe[][] = []
  for (let index = 0; index < recipes.length; index += PAGE_SIZE) {
    pages.push(recipes.slice(index, index + PAGE_SIZE))
  }
  return pages
}

export function MarketShelfCarousel({
  recipes,
  selectedRecipeId,
  disabled,
  onSelect,
}: {
  recipes: readonly CraftRecipe[]
  selectedRecipeId?: string
  disabled: boolean
  onSelect: (recipe: CraftRecipe) => void
}) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)

  const pages = chunkRecipes(recipes)
  const pageCount = Math.max(1, pages.length)
  const activePage = Math.min(page, pageCount - 1)

  function handleScroll() {
    const viewport = viewportRef.current
    if (!viewport || viewport.clientWidth <= 0) return
    const next = Math.max(
      0,
      Math.min(
        pageCount - 1,
        Math.round(viewport.scrollLeft / viewport.clientWidth),
      ),
    )
    setPage(next)
  }

  function goToPage(nextPage: number) {
    const clamped = Math.max(0, Math.min(pageCount - 1, nextPage))
    setPage(clamped)
    const viewport = viewportRef.current
    if (!viewport) return
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    viewport.scrollTo?.({
      left: clamped * viewport.clientWidth,
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }

  return (
    <div className="relative flex w-full flex-col items-center px-1.5 pb-2.5">
      <div className="relative flex w-full items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          disabled={disabled || activePage <= 0}
          aria-label="Página anterior da bancada"
          onClick={() => goToPage(activePage - 1)}
          className="z-10 size-8 shrink-0 rounded-full border border-[var(--border)]/45 bg-[var(--background)]/55 text-[var(--text-heading)] hover:border-[var(--gold-primary)] hover:bg-[var(--background)]/80 disabled:opacity-30"
        >
          <ChevronLeft aria-hidden className="size-4" />
        </Button>

        <div
          ref={viewportRef}
          role="region"
          aria-label="Itens na bancada"
          onScroll={handleScroll}
          className="flex min-w-0 flex-1 snap-x snap-mandatory overflow-x-auto pt-8 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {pages.length > 0 ? (
            pages.map((group, pageIndex) => (
              <div
                key={group.map((entry) => entry.id).join(',')}
                data-slot="market-shelf-page"
                data-page={pageIndex}
                className="grid w-full shrink-0 snap-start grid-cols-3 items-end gap-2 px-1"
              >
                {group.map((recipe, columnIndex) => {
                  const isSelected = recipe.id === selectedRecipeId
                  return (
                    <button
                      key={recipe.id}
                      type="button"
                      disabled={disabled}
                      aria-pressed={isSelected}
                      aria-label={recipe.item.name}
                      onClick={() => onSelect(recipe)}
                      className={cn(
                        'group relative flex h-24 cursor-pointer flex-col items-center justify-end rounded-[var(--rounded)] px-1 pb-1 outline-none transition-transform focus-visible:ring-2 focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60',
                        isSelected && 'z-10',
                      )}
                    >
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          data-slot="market-shelf-tooltip"
                          className={cn(
                            'market-shelf-tooltip',
                            columnIndex === 0 && 'market-shelf-tooltip-left',
                            columnIndex === 2 && 'market-shelf-tooltip-right',
                          )}
                        >
                          {recipe.item.name}
                        </span>
                      )}
                      <img
                        src={getItemImage(recipe.item.image)}
                        alt=""
                        className={cn(
                          'size-20 object-contain drop-shadow-[0_6px_8px_rgba(8,5,3,0.72)] motion-safe:transition-transform motion-safe:duration-200',
                          isSelected
                            ? 'scale-108 brightness-110'
                            : 'group-hover:scale-105',
                        )}
                      />
                      <span
                        aria-hidden="true"
                        data-slot="market-shelf-ring"
                        className={cn(
                          'market-shelf-ring',
                          isSelected && 'market-shelf-ring-selected',
                        )}
                      />
                    </button>
                  )
                })}
              </div>
            ))
          ) : (
            <div className="h-24 w-full shrink-0" aria-hidden="true" />
          )}
        </div>

        <Button
          variant="ghost"
          size="icon"
          disabled={disabled || activePage >= pageCount - 1}
          aria-label="Próxima página da bancada"
          onClick={() => goToPage(activePage + 1)}
          className="z-10 size-8 shrink-0 rounded-full border border-[var(--border)]/45 bg-[var(--background)]/55 text-[var(--text-heading)] hover:border-[var(--gold-primary)] hover:bg-[var(--background)]/80 disabled:opacity-30"
        >
          <ChevronRight aria-hidden className="size-4" />
        </Button>
      </div>

      <div
        aria-hidden="true"
        data-slot="market-carousel-bullets"
        className="mt-1 flex items-center justify-center gap-1.5"
      >
        {Array.from({ length: pageCount }, (_, index) => (
          <span
            key={index}
            data-slot="market-carousel-bullet"
            data-active={index === activePage ? 'true' : undefined}
            className="market-carousel-bullet"
          />
        ))}
      </div>
    </div>
  )
}
