import { useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { BREAD_CATEGORIES, BREAD_CATALOG, formatRupiah } from './breadCatalog'
import type { BreadCategory, BreadId } from './breadCatalog'

interface BreadCatalogProps {
  countsByBreadId: Record<BreadId, number>
  draggingBreadId?: BreadId | null
  onAddBread: (breadId: BreadId) => void
  onRemoveBread: (breadId: BreadId) => void
  onStartCatalogDrag?: (
    breadId: BreadId,
    event: ReactPointerEvent<HTMLElement>,
  ) => void
}

export function BreadCatalog({
  countsByBreadId,
  draggingBreadId = null,
  onAddBread,
  onRemoveBread,
  onStartCatalogDrag,
}: BreadCatalogProps) {
  const [activeCategory, setActiveCategory] = useState<BreadCategory>('Semua')

  const visibleBreads =
    activeCategory === 'Semua'
      ? BREAD_CATALOG
      : BREAD_CATALOG.filter((item) => item.category === activeCategory)

  return (
    <section aria-label="Pilihan roti" className="w-full">
      {/* Category tabs */}
      <div className="px-4">
        <div
          role="tablist"
          aria-label="Kategori roti"
          className="flex items-center justify-center gap-5 sm:gap-8 border-b border-[#3B2314]/12 max-w-md mx-auto overflow-x-auto no-scrollbar"
        >
          {BREAD_CATEGORIES.map((category) => {
            const isActive = activeCategory === category
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCategory(category)}
                className={`relative pb-2.5 text-sm whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'font-semibold text-[#3B2314]'
                    : 'font-medium text-[#7A5B47] hover:text-[#3B2314]'
                }`}
              >
                {category}
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-[#3B2314]"
                  />
                ) : null}
              </button>
            )
          })}
        </div>
      </div>

      {/* Mobile horizontal snap shelf + Desktop single-row centered shelf */}
      <div className="mt-4 sm:mt-5 max-w-6xl mx-auto">
        <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-4 px-5 pt-1.5 pb-2 sm:flex-wrap sm:justify-center sm:overflow-visible sm:gap-x-4 sm:gap-y-5 lg:gap-x-3 xl:gap-x-4 sm:px-6">
          {visibleBreads.map((item) => {
            const qty = countsByBreadId[item.id]
            const isDragging = draggingBreadId === item.id

            return (
              <article
                key={item.id}
                className="group relative flex flex-col items-center shrink-0 snap-start w-[134px] sm:w-[136px] lg:w-[126px] xl:w-[138px]"
              >
                <div
                  onPointerDown={(event) =>
                    onStartCatalogDrag?.(item.id, event)
                  }
                  className={`w-full flex flex-col items-center cursor-grab active:cursor-grabbing select-none transition-opacity duration-150 ${
                    isDragging ? 'opacity-60 touch-none' : 'touch-pan-x'
                  }`}
                >
                  <div className="relative w-full h-24 sm:h-26 flex items-center justify-center px-2">
                    <img
                      src={item.image}
                      alt={item.name}
                      draggable={false}
                      className="max-h-full max-w-full object-contain select-none drop-shadow-[0_12px_16px_rgba(59,35,20,0.16)] transition-transform duration-200 group-hover:-translate-y-1"
                    />

                    {qty > 0 ? (
                      <span
                        aria-label={`${qty} di nampan`}
                        className="absolute top-0 right-1 inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded-full bg-[#3B2314] text-[#F6EFE2] text-xs font-semibold tabular-nums-crisp shadow-sm"
                      >
                        ×{qty}
                      </span>
                    ) : null}
                  </div>

                  <h3 className="mt-1 text-[13px] sm:text-[13.5px] font-semibold text-[#3B2314] text-center leading-snug min-h-[2.1rem] flex items-center justify-center">
                    {item.name}
                  </h3>

                  <p className="mt-0.5 text-xs font-medium text-[#7A5B47] tabular-nums-crisp">
                    {formatRupiah(item.price)}
                  </p>
                </div>

                <div className="mt-2 flex items-center justify-center gap-2 min-h-[34px]">
                  {qty > 0 ? (
                    <button
                      type="button"
                      onClick={() => onRemoveBread(item.id)}
                      aria-label={`Kurangi ${item.name}`}
                      className="w-9 h-9 rounded-full bg-white text-[#3B2314] border border-[#3B2314]/14 shadow-[0_2px_8px_rgba(59,35,20,0.08)] flex items-center justify-center text-base font-semibold hover:bg-[#3B2314] hover:text-[#F6EFE2] active:scale-95 transition-all cursor-pointer"
                    >
                      −
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => onAddBread(item.id)}
                    aria-label={`Tambah ${item.name}`}
                    className="w-9 h-9 rounded-full bg-white text-[#3B2314] border border-[#3B2314]/14 shadow-[0_2px_8px_rgba(59,35,20,0.08)] flex items-center justify-center text-base font-semibold hover:bg-[#3B2314] hover:text-[#F6EFE2] active:scale-95 transition-all cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
