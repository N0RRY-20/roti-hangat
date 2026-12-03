import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { ClientOnly } from '@tanstack/react-router'
import {
  BREAD_BY_ID,
  BREAD_CATALOG,
  TRAY_SLOTS_3D,
  formatRupiah,
} from './breadCatalog'
import type { BreadId, OrderItemLine, TrayItem } from './breadCatalog'
import { BreadCatalog } from './BreadCatalog'
import { CheckoutModal } from './CheckoutModal'

const WoodenTray3DCanvas = lazy(() => import('./WoodenTray3DCanvas'))

interface CatalogDragState {
  breadId: BreadId
  x: number
  y: number
  ndc: { x: number; y: number } | null
  isOverTray: boolean
}

function Tray3DPlaceholder() {
  return (
    <div className="flex h-[340px] w-full flex-col items-center justify-center rounded-3xl border border-[#3B2314]/12 bg-[#EFE3D0]/80 text-center shadow-[0_14px_38px_-16px_rgba(59,35,20,0.16)] sm:h-[400px]">
      <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#D97736]/30 border-t-[#D97736]" />
      <p className="font-serif-display mt-3 text-base font-bold text-[#3B2314]">
        Menyiapkan nampan kayu 3D...
      </p>
      <p className="mt-1 text-xs text-[#7A5B47]">
        Meracik pencahayaan hangat dan tekstur roti segar
      </p>
    </div>
  )
}

function createInitialCounts(): Record<BreadId, number> {
  return {
    'roti-tawar-susu': 0,
    'roti-sobek-cokelat': 0,
    'croissant-mentega': 0,
    'cinnamon-roll': 0,
    baguette: 0,
    'sourdough-bulat': 0,
    'donat-gula': 0,
  }
}

function removeItemAndPromoteOverflow(
  items: readonly TrayItem[],
  removeIndex: number,
): TrayItem[] {
  const removed = items[removeIndex]
  const next = items.filter((_, idx) => idx !== removeIndex)

  if (removed.slotIndex >= 0 && removed.slotIndex < TRAY_SLOTS_3D.length) {
    const overflowIdx = next.findIndex(
      (item) => item.slotIndex >= TRAY_SLOTS_3D.length,
    )
    if (overflowIdx !== -1) {
      next[overflowIdx] = {
        ...next[overflowIdx],
        slotIndex: removed.slotIndex,
      }
    }
  }

  return next
}

export function BakeryStorefront3D() {
  const nextInstanceSeqRef = useRef(0)
  const canvasContainerRef = useRef<HTMLDivElement | null>(null)
  const projectedDropPosRef = useRef<[number, number] | null>(null)
  const catalogDragCleanupRef = useRef<(() => void) | null>(null)

  const [trayItems, setTrayItems] = useState<TrayItem[]>([])
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(
    null,
  )
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
  const [catalogDrag, setCatalogDrag] = useState<CatalogDragState | null>(null)

  useEffect(() => {
    return () => {
      catalogDragCleanupRef.current?.()
    }
  }, [])

  const countsByBreadId = createInitialCounts()
  let totalPrice = 0

  for (const item of trayItems) {
    countsByBreadId[item.breadId] += 1
    totalPrice += BREAD_BY_ID[item.breadId].price
  }

  const totalItems = trayItems.length

  const orderLines: OrderItemLine[] = []
  for (const bread of BREAD_CATALOG) {
    const qty = countsByBreadId[bread.id]
    if (qty > 0) {
      orderLines.push({
        bread,
        quantity: qty,
        subtotal: bread.price * qty,
      })
    }
  }

  const handleAddBread = useCallback(
    (breadId: BreadId, customPos?: [number, number]): void => {
      nextInstanceSeqRef.current += 1
      const seq = nextInstanceSeqRef.current
      const instanceId = `tray-${breadId}-${seq}`

      setTrayItems((prev) => {
        const occupied = new Set<number>()
        for (const item of prev) {
          if (item.slotIndex < TRAY_SLOTS_3D.length) {
            occupied.add(item.slotIndex)
          }
        }

        let freeSlot = TRAY_SLOTS_3D.length
        for (let i = 0; i < TRAY_SLOTS_3D.length; i += 1) {
          if (!occupied.has(i)) {
            freeSlot = i
            break
          }
        }

        const newItem: TrayItem = customPos
          ? { instanceId, breadId, slotIndex: freeSlot, customPos }
          : { instanceId, breadId, slotIndex: freeSlot }

        return [...prev, newItem]
      })
    },
    [],
  )

  const handleRemoveBread = useCallback(
    (breadId: BreadId): void => {
      setTrayItems((prev) => {
        let targetIdx = -1
        for (let i = prev.length - 1; i >= 0; i -= 1) {
          if (prev[i].breadId === breadId) {
            targetIdx = i
            break
          }
        }
        if (targetIdx === -1) {
          return prev
        }

        const removed = prev[targetIdx]
        if (selectedInstanceId === removed.instanceId) {
          setSelectedInstanceId(null)
        }
        return removeItemAndPromoteOverflow(prev, targetIdx)
      })
    },
    [selectedInstanceId],
  )

  const handleMoveItem = useCallback(
    (instanceId: string, pos: [number, number]): void => {
      setTrayItems((prev) =>
        prev.map((item) =>
          item.instanceId === instanceId ? { ...item, customPos: pos } : item,
        ),
      )
    },
    [],
  )

  const handleLiftSelected = useCallback((instanceId: string): void => {
    setTrayItems((prev) => {
      const targetIdx = prev.findIndex((item) => item.instanceId === instanceId)
      if (targetIdx === -1) {
        return prev
      }
      return removeItemAndPromoteOverflow(prev, targetIdx)
    })
    setSelectedInstanceId((prevSelected) =>
      prevSelected === instanceId ? null : prevSelected,
    )
  }, [])

  const handleClearTray = (): void => {
    setTrayItems([])
    setSelectedInstanceId(null)
  }

  const handleStartNewOrder = (): void => {
    setTrayItems([])
    setSelectedInstanceId(null)
    setIsCheckoutOpen(false)
  }

  const handleStartCatalogDrag = useCallback(
    (breadId: BreadId, event: ReactPointerEvent<HTMLElement>): void => {
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return
      }
      if (event.pointerType === 'mouse') {
        event.preventDefault()
      }

      catalogDragCleanupRef.current?.()

      const pointerId = event.pointerId
      const startX = event.clientX
      const startY = event.clientY
      const pointerType = event.pointerType
      let active = false

      const computeTrayCoords = (
        clientX: number,
        clientY: number,
      ): { isOverTray: boolean; ndc: { x: number; y: number } | null } => {
        const container = canvasContainerRef.current
        if (!container) {
          return { isOverTray: false, ndc: null }
        }
        const rect = container.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) {
          return { isOverTray: false, ndc: null }
        }
        const inside =
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom

        if (!inside) {
          return { isOverTray: false, ndc: null }
        }

        return {
          isOverTray: true,
          ndc: {
            x: ((clientX - rect.left) / rect.width) * 2 - 1,
            y: -((clientY - rect.top) / rect.height) * 2 + 1,
          },
        }
      }

      const cleanup = (): void => {
        window.removeEventListener('pointermove', handlePointerMove)
        window.removeEventListener('pointerup', handlePointerUp)
        window.removeEventListener('pointercancel', handlePointerCancel)
        catalogDragCleanupRef.current = null
        document.body.style.userSelect = ''
        setCatalogDrag(null)
      }

      const handlePointerMove = (moveEvent: PointerEvent): void => {
        if (moveEvent.pointerId !== pointerId) return

        const dx = moveEvent.clientX - startX
        const dy = moveEvent.clientY - startY

        if (!active) {
          if (pointerType === 'touch') {
            if (Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy)) {
              cleanup()
              return
            }
            if (Math.abs(dy) <= 10 || Math.abs(dy) <= Math.abs(dx)) {
              return
            }
          } else if (Math.hypot(dx, dy) <= 6) {
            return
          }

          active = true
          document.body.style.userSelect = 'none'
        }

        const { isOverTray, ndc } = computeTrayCoords(
          moveEvent.clientX,
          moveEvent.clientY,
        )
        setCatalogDrag({
          breadId,
          x: moveEvent.clientX,
          y: moveEvent.clientY,
          ndc,
          isOverTray,
        })
      }

      const handlePointerUp = (upEvent: PointerEvent): void => {
        if (upEvent.pointerId !== pointerId) return
        const wasActive = active
        const { isOverTray } = computeTrayCoords(
          upEvent.clientX,
          upEvent.clientY,
        )
        const dropPos = projectedDropPosRef.current
        cleanup()

        if (wasActive && isOverTray) {
          handleAddBread(breadId, dropPos ?? undefined)
        }
      }

      const handlePointerCancel = (cancelEvent: PointerEvent): void => {
        if (cancelEvent.pointerId !== pointerId) return
        cleanup()
      }

      catalogDragCleanupRef.current = cleanup
      window.addEventListener('pointermove', handlePointerMove)
      window.addEventListener('pointerup', handlePointerUp)
      window.addEventListener('pointercancel', handlePointerCancel)
    },
    [handleAddBread],
  )

  return (
    <div className="min-h-dvh bg-[#F6EFE2] pb-16 text-[#3B2314]">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-[#3B2314]/8 bg-[#F6EFE2]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="font-serif-display truncate text-xl font-bold tracking-tight text-[#3B2314] sm:text-2xl">
              Roti Hangat
            </span>
            <span className="inline-flex shrink-0 items-center rounded-full border border-[#3B2314]/12 bg-[#3B2314]/8 px-2.5 py-0.5 text-[11px] font-semibold text-[#6D4C38]">
              Versi 3D Interaktif
            </span>
          </div>

          <button
            type="button"
            disabled={totalItems === 0}
            onClick={() => setIsCheckoutOpen(true)}
            className={`tabular-nums-crisp inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold sm:text-sm ${
              totalItems > 0
                ? 'cursor-pointer bg-[#3B2314] text-[#F6EFE2] shadow-sm hover:bg-[#53331E] active:scale-95'
                : 'cursor-default border border-[#3B2314]/10 bg-white/70 text-[#7A5B47]'
            }`}
          >
            <svg
              viewBox="0 0 20 20"
              className="h-4 w-4 shrink-0 fill-none stroke-current"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 7h12l-1 9H5L4 7Z" />
              <path d="M7.5 7V5.5a2.5 2.5 0 0 1 5 0V7" />
            </svg>
            <span>
              {totalItems > 0 ? `${totalItems} roti` : 'Nampan kosong'}
            </span>
          </button>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-2xl px-4 pb-3 pt-5 text-center sm:px-6 sm:pb-4 sm:pt-6">
          <h1 className="font-serif-display text-2xl font-bold leading-[1.14] tracking-tight text-[#3B2314] sm:text-4xl">
            Keluar oven, langsung ke tanganmu.
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#6D4C38]">
            Pilih atau seret roti ke nampan kayu 3D, bayar QRIS. Pesanan masuk
            ke WhatsApp kami.
          </p>
        </section>

        {/* Bread catalog shelf */}
        <BreadCatalog
          countsByBreadId={countsByBreadId}
          onAddBread={handleAddBread}
          onRemoveBread={handleRemoveBread}
          onStartCatalogDrag={handleStartCatalogDrag}
          draggingBreadId={catalogDrag?.breadId ?? null}
        />

        {/* Interactive 3D Wooden Tray */}
        <section
          aria-label="Nampan kayu 3D pilihanmu"
          className="mx-auto mt-5 max-w-4xl px-4 sm:mt-6 sm:px-6"
        >
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="tabular-nums-crisp text-sm font-medium text-[#6D4C38]">
              {totalItems === 0
                ? 'Nampanmu masih kosong.'
                : `Nampanmu berisi ${totalItems} roti hangat.`}
            </p>

            {totalItems > 0 ? (
              <button
                type="button"
                onClick={handleClearTray}
                className="cursor-pointer text-xs font-semibold text-[#8C5A3C] underline decoration-[#3B2314]/25 underline-offset-4 hover:text-[#3B2314] hover:decoration-[#3B2314]"
              >
                Kosongkan
              </button>
            ) : null}
          </div>

          <ClientOnly fallback={<Tray3DPlaceholder />}>
            <Suspense fallback={<Tray3DPlaceholder />}>
              <WoodenTray3DCanvas
                trayItems={trayItems}
                selectedInstanceId={selectedInstanceId}
                onSelectItem={setSelectedInstanceId}
                onLiftSelected={handleLiftSelected}
                onMoveItem={handleMoveItem}
                canvasContainerRef={canvasContainerRef}
                isCatalogDropOver={catalogDrag?.isOverTray ?? false}
                catalogDraggingBreadName={
                  catalogDrag ? BREAD_BY_ID[catalogDrag.breadId].name : null
                }
                catalogDragNdc={catalogDrag?.ndc ?? null}
                projectedDropPosRef={projectedDropPosRef}
              />
            </Suspense>
          </ClientOnly>
        </section>
      </main>

      {/* Floating drag ghost overlay */}
      {catalogDrag ? (
        <div
          aria-hidden="true"
          style={{
            transform: `translate3d(${catalogDrag.x}px, ${catalogDrag.y}px, 0) translate(-50%, -65%)`,
          }}
          className="pointer-events-none fixed left-0 top-0 z-50 flex items-center gap-2 rounded-2xl border border-[#3B2314]/15 bg-[#FFFDF9]/95 px-3 py-2 shadow-[0_14px_30px_rgba(59,35,20,0.24)] backdrop-blur-xs"
        >
          <img
            src={BREAD_BY_ID[catalogDrag.breadId].image}
            alt=""
            className="h-11 w-11 object-contain drop-shadow-xs"
          />
          <div className="pr-1">
            <p className="text-xs font-bold text-[#3B2314]">
              {BREAD_BY_ID[catalogDrag.breadId].name}
            </p>
            <p className="text-[10px] font-semibold text-[#B35A1F]">
              {catalogDrag.isOverTray
                ? 'Lepas di nampan 3D'
                : 'Seret ke nampan'}
            </p>
          </div>
        </div>
      ) : null}

      {/* Floating bottom CTA bar */}
      {totalItems > 0 ? (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2">
          <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-full border border-[#F6EFE2]/12 bg-[#3B2314] py-2 pl-5 pr-2 text-[#F6EFE2] shadow-[0_14px_34px_rgba(59,35,20,0.3)]">
            <p className="tabular-nums-crisp truncate text-xs font-semibold sm:text-sm">
              {totalItems} roti · {formatRupiah(totalPrice)}
            </p>
            <button
              type="button"
              onClick={() => setIsCheckoutOpen(true)}
              className="shrink-0 cursor-pointer rounded-full bg-[#F6EFE2] px-4 py-2 text-xs font-bold text-[#3B2314] hover:bg-white active:scale-[0.98] sm:text-sm"
            >
              Lihat Pesanan →
            </button>
          </div>
        </div>
      ) : null}

      <CheckoutModal
        isOpen={isCheckoutOpen}
        items={orderLines}
        totalItems={totalItems}
        totalPrice={totalPrice}
        onAddBread={handleAddBread}
        onRemoveBread={handleRemoveBread}
        onClose={() => setIsCheckoutOpen(false)}
        onStartNewOrder={handleStartNewOrder}
      />
    </div>
  )
}
