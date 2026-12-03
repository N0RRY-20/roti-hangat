import { useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { BREAD_CATEGORIES, BREAD_CATALOG, formatRupiah } from './breadCatalog'
import type { BreadCategory, BreadId } from './breadCatalog'

interface BreadCatalogProps {
  countsByBreadId: Record<BreadId, number>
  onAddBread: (breadId: BreadId) => void
  onRemoveBread: (breadId: BreadId) => void
  onStartCatalogDrag?: (
    breadId: BreadId,
    event: ReactPointerEvent<HTMLElement>,
  ) => void
  draggingBreadId?: BreadId | null
}

export function BreadCatalog({
  countsByBreadId,
  onAddBread,
  onRemoveBread,
  onStartCatalogDrag,
  draggingBreadId = null,
}: BreadCatalogProps) {
  const [activeCategory, setActiveCategory] = useState<BreadCategory>('Semua')

  const visibleBreads =
    activeCategory === 'Semua'
      ? BREAD_CATALOG
      : BREAD_CATALOG.filter((item) => item.category === activeCategory)

  return (
    <section aria-label="Pilihan roti" className="w-full">
      {/* Category tabs: intentionally zero CSS transition so active state switches instantaneously during WebGL shader compile */}
      <div className="px-4">
        <div
          role="tablist"
          aria-label="Kategori roti"
          className="no-scrollbar mx-auto flex max-w-md items-center justify-center gap-5 overflow-x-auto border-b border-[#3B2314]/12 sm:gap-8"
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
                className={`relative cursor-pointer whitespace-nowrap pb-2 text-sm ${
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

      {/* Mobile horizontal snap shelf + Desktop single horizontal row for all 7 items */}
      <div className="mx-auto mt-4 max-w-6xl sm:mt-5">
        <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 pt-1 sm:px-6 lg:flex-nowrap lg:justify-center lg:gap-3 lg:overflow-visible">
          {visibleBreads.map((item) => {
            const qty = countsByBreadId[item.id]
            const isDragging = draggingBreadId === item.id

            return (
              <article
                key={item.id}
                className="group relative flex w-[134px] shrink-0 snap-start flex-col items-center lg:w-auto lg:min-w-0 lg:flex-1 lg:max-w-[152px]"
              >
                <div
                  onPointerDown={
                    onStartCatalogDrag
                      ? (event) => onStartCatalogDrag(item.id, event)
                      : undefined
                  }
                  title={`Seret ${item.name} ke nampan 3D`}
                  className={`relative flex h-24 w-full touch-pan-x cursor-grab select-none items-center justify-center px-1.5 active:cursor-grabbing sm:h-24 ${
                    isDragging ? 'opacity-60' : ''
                  }`}
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    draggable={false}
                    className="pointer-events-none max-h-full max-w-full select-none object-contain drop-shadow-[0_10px_14px_rgba(59,35,20,0.16)] transition-transform duration-200 group-hover:-translate-y-1"
                  />

                  {qty > 0 ? (
                    <span
                      aria-label={`${qty} di nampan`}
                      className="tabular-nums-crisp pointer-events-none absolute right-0.5 top-0 inline-flex h-6 min-w-[26px] items-center justify-center rounded-full bg-[#3B2314] px-1.5 text-xs font-semibold text-[#F6EFE2] shadow-sm"
                    >
                      ×{qty}
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-1 flex min-h-[2.1rem] items-center justify-center text-center text-[13px] font-semibold leading-tight text-[#3B2314] lg:text-[13.5px]">
                  {item.name}
                </h3>

                <p className="tabular-nums-crisp mt-0.5 text-xs font-medium text-[#7A5B47]">
                  {formatRupiah(item.price)}
                </p>

                <div className="mt-2 flex min-h-[34px] items-center justify-center gap-2">
                  {qty > 0 ? (
                    <button
                      type="button"
                      onClick={() => onRemoveBread(item.id)}
                      aria-label={`Kurangi ${item.name}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#3B2314]/14 bg-white text-base font-semibold text-[#3B2314] shadow-[0_2px_8px_rgba(59,35,20,0.08)] hover:bg-[#3B2314] hover:text-[#F6EFE2] active:scale-95"
                    >
                      −
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => onAddBread(item.id)}
                    aria-label={`Tambah ${item.name}`}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#3B2314]/14 bg-white text-base font-semibold text-[#3B2314] shadow-[0_2px_8px_rgba(59,35,20,0.08)] hover:bg-[#3B2314] hover:text-[#F6EFE2] active:scale-95"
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
