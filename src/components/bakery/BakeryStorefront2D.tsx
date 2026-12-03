import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  BREAD_BY_ID,
  BREAD_CATALOG,
  TRAY_SLOTS_2D,
  formatRupiah,
} from './breadCatalog'
import type { BreadId, OrderItemLine, TrayItemInstance } from './breadCatalog'
import { BreadCatalog } from './BreadCatalog'
import { CheckoutModal } from './CheckoutModal'
import { WoodenTray2D } from './WoodenTray2D'

interface CatalogDragState {
  breadId: BreadId
  clientX: number
  clientY: number
  isOverTray: boolean
}

interface PendingCatalogDrag {
  breadId: BreadId
  startX: number
  startY: number
  pointerType: string
  pointerId: number
  isActive: boolean
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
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

export function BakeryStorefront2D() {
  const [trayItems, setTrayItems] = useState<TrayItemInstance[]>([])
  const [exitingIds, setExitingIds] = useState<Set<string>>(() => new Set())
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false)
  const [catalogDrag, setCatalogDrag] = useState<CatalogDragState | null>(null)

  const nextInstanceSeqRef = useRef(0)
  const traySurfaceRef = useRef<HTMLDivElement | null>(null)
  const pendingCatalogDragRef = useRef<PendingCatalogDrag | null>(null)
  const catalogDragCleanupRef = useRef<(() => void) | null>(null)

  const activeItems = trayItems.filter(
    (item) => !exitingIds.has(item.instanceId),
  )

  const countsByBreadId = createInitialCounts()
  let totalPrice = 0

  for (const item of activeItems) {
    countsByBreadId[item.breadId] += 1
    totalPrice += BREAD_BY_ID[item.breadId].price
  }

  const totalItems = activeItems.length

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

  const handleAddBread = (
    breadId: BreadId,
    dropCoords?: { xPercent: number; yPercent: number },
  ): void => {
    nextInstanceSeqRef.current += 1
    const seq = nextInstanceSeqRef.current

    const occupiedSlots = new Set(
      activeItems.slice(0, TRAY_SLOTS_2D.length).map((item) => item.slotIndex),
    )

    let chosenSlot = activeItems.length % TRAY_SLOTS_2D.length
    for (const [slotIdx] of TRAY_SLOTS_2D.entries()) {
      if (!occupiedSlots.has(slotIdx)) {
        chosenSlot = slotIdx
        break
      }
    }

    const newInstance: TrayItemInstance = {
      instanceId: `tray-${breadId}-${seq}`,
      breadId,
      slotIndex: chosenSlot,
      jitterX: (Math.random() - 0.5) * 2.8,
      jitterY: (Math.random() - 0.5) * 2.4,
      rotationDeg: (Math.random() - 0.5) * 10,
      ...(dropCoords
        ? {
            customXPercent: dropCoords.xPercent,
            customYPercent: dropCoords.yPercent,
          }
        : {}),
    }

    setTrayItems((prev) => [...prev, newInstance])
  }

  const handleAddBreadRef = useRef(handleAddBread)
  useEffect(() => {
    handleAddBreadRef.current = handleAddBread
  })

  useEffect(() => {
    return () => {
      catalogDragCleanupRef.current?.()
    }
  }, [])

  const handleStartCatalogDrag = (
    breadId: BreadId,
    event: ReactPointerEvent<HTMLElement>,
  ): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }

    catalogDragCleanupRef.current?.()

    if (event.pointerType === 'mouse') {
      event.preventDefault()
    }

    pendingCatalogDragRef.current = {
      breadId,
      startX: event.clientX,
      startY: event.clientY,
      pointerType: event.pointerType,
      pointerId: event.pointerId,
      isActive: false,
    }

    const previousUserSelect = document.body.style.userSelect
    let appliedUserSelect = false

    const computeTrayHit = (clientX: number, clientY: number) => {
      const rect = traySurfaceRef.current?.getBoundingClientRect()
      if (!rect || rect.width === 0 || rect.height === 0) {
        return { isOver: false, rect: null }
      }
      const margin = 8
      const isOver =
        clientX >= rect.left - margin &&
        clientX <= rect.right + margin &&
        clientY >= rect.top - margin &&
        clientY <= rect.bottom + margin
      return { isOver, rect }
    }

    const cleanup = (): void => {
      window.removeEventListener('pointermove', handleWindowPointerMove)
      window.removeEventListener('pointerup', handleWindowPointerUp)
      window.removeEventListener('pointercancel', handleWindowPointerCancel)
      if (appliedUserSelect) {
        document.body.style.userSelect = previousUserSelect
        appliedUserSelect = false
      }
      pendingCatalogDragRef.current = null
      catalogDragCleanupRef.current = null
      setCatalogDrag(null)
    }

    const handleWindowPointerMove = (moveEvent: PointerEvent): void => {
      const pending = pendingCatalogDragRef.current
      if (!pending || moveEvent.pointerId !== pending.pointerId) {
        return
      }

      const dx = moveEvent.clientX - pending.startX
      const dy = moveEvent.clientY - pending.startY

      if (!pending.isActive) {
        if (pending.pointerType === 'touch') {
          if (Math.abs(dx) > 10 && Math.abs(dx) >= dy) {
            cleanup()
            return
          }
          if (!(dy > 10 && dy > Math.abs(dx) * 1.1)) {
            return
          }
        } else if (Math.hypot(dx, dy) <= 6) {
          return
        }

        pending.isActive = true
        appliedUserSelect = true
        document.body.style.userSelect = 'none'
      }

      const { isOver } = computeTrayHit(moveEvent.clientX, moveEvent.clientY)
      setCatalogDrag({
        breadId: pending.breadId,
        clientX: moveEvent.clientX,
        clientY: moveEvent.clientY,
        isOverTray: isOver,
      })
    }

    const handleWindowPointerUp = (upEvent: PointerEvent): void => {
      const pending = pendingCatalogDragRef.current
      if (!pending || upEvent.pointerId !== pending.pointerId) {
        return
      }

      const wasActive = pending.isActive
      const draggedBreadId = pending.breadId
      const { isOver, rect } = wasActive
        ? computeTrayHit(upEvent.clientX, upEvent.clientY)
        : { isOver: false, rect: null }

      cleanup()

      if (wasActive && isOver && rect) {
        const rawX = ((upEvent.clientX - rect.left) / rect.width) * 100
        const rawY = ((upEvent.clientY - rect.top) / rect.height) * 100
        const xPercent = clamp(rawX, 20, 80)
        const yPercent = clamp(rawY, 28, 72)
        handleAddBreadRef.current(draggedBreadId, { xPercent, yPercent })
      }
    }

    const handleWindowPointerCancel = (cancelEvent: PointerEvent): void => {
      const pending = pendingCatalogDragRef.current
      if (!pending || cancelEvent.pointerId !== pending.pointerId) {
        return
      }
      cleanup()
    }

    catalogDragCleanupRef.current = cleanup
    window.addEventListener('pointermove', handleWindowPointerMove)
    window.addEventListener('pointerup', handleWindowPointerUp)
    window.addEventListener('pointercancel', handleWindowPointerCancel)
  }

  const handleMoveInstance = (
    instanceId: string,
    xPercent: number,
    yPercent: number,
  ): void => {
    setTrayItems((prev) =>
      prev.map((item) =>
        item.instanceId === instanceId
          ? {
              ...item,
              customXPercent: xPercent,
              customYPercent: yPercent,
            }
          : item,
      ),
    )
  }

  const handleRequestRemoveInstance = (instanceId: string): void => {
    if (exitingIds.has(instanceId)) {
      return
    }

    const itemIndex = trayItems.findIndex(
      (item) => item.instanceId === instanceId,
    )
    if (itemIndex === -1) {
      return
    }

    if (itemIndex >= 12) {
      setTrayItems((prev) =>
        prev.filter((item) => item.instanceId !== instanceId),
      )
      return
    }

    setExitingIds((prev) => {
      const next = new Set(prev)
      next.add(instanceId)
      return next
    })
  }

  const handleRemoveBread = (breadId: BreadId): void => {
    const target = [...trayItems]
      .reverse()
      .find(
        (item) => item.breadId === breadId && !exitingIds.has(item.instanceId),
      )

    if (!target) {
      return
    }

    handleRequestRemoveInstance(target.instanceId)
  }

  const handleFinishRemoveInstance = (instanceId: string): void => {
    setTrayItems((prev) =>
      prev.filter((item) => item.instanceId !== instanceId),
    )
    setExitingIds((prev) => {
      if (!prev.has(instanceId)) {
        return prev
      }
      const next = new Set(prev)
      next.delete(instanceId)
      return next
    })
  }

  const handleClearTray = (): void => {
    if (activeItems.length === 0) {
      return
    }

    const visibleToExit = trayItems.slice(0, 12).map((item) => item.instanceId)

    setTrayItems((prev) => prev.slice(0, 12))
    setExitingIds((prev) => {
      const next = new Set(prev)
      for (const id of visibleToExit) {
        next.add(id)
      }
      return next
    })
  }

  const handleStartNewOrder = (): void => {
    setTrayItems([])
    setExitingIds(new Set())
    setIsCheckoutOpen(false)
  }

  return (
    <div className="min-h-dvh bg-[#F6EFE2] text-[#3B2314] pb-24">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-[#F6EFE2]/90 backdrop-blur-md border-b border-[#3B2314]/8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-serif-display text-xl sm:text-2xl font-bold tracking-tight text-[#3B2314] truncate">
              Roti Hangat
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#3B2314]/8 text-[#6D4C38] border border-[#3B2314]/10 shrink-0">
              Versi 2D
            </span>
          </div>

          <button
            type="button"
            disabled={totalItems === 0}
            onClick={() => setIsCheckoutOpen(true)}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-semibold tabular-nums-crisp transition-all ${
              totalItems > 0
                ? 'bg-[#3B2314] text-[#F6EFE2] shadow-sm hover:bg-[#53331E] active:scale-95 cursor-pointer'
                : 'bg-white/70 text-[#7A5B47] border border-[#3B2314]/10 cursor-default'
            }`}
          >
            <svg
              viewBox="0 0 20 20"
              className="w-4 h-4 fill-none stroke-current shrink-0"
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
        <section className="px-4 sm:px-6 pt-5 sm:pt-6 pb-3 sm:pb-4 text-center max-w-2xl mx-auto">
          <h1 className="font-serif-display text-3xl sm:text-4xl lg:text-[2.55rem] font-bold tracking-tight leading-[1.13] text-[#3B2314]">
            Keluar oven, langsung ke tanganmu.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#6D4C38] leading-relaxed max-w-lg mx-auto">
            Pilih atau seret roti ke nampan, bayar QRIS. Pesanan masuk ke
            WhatsApp kami.
          </p>
        </section>

        {/* Bread catalog shelf */}
        <BreadCatalog
          countsByBreadId={countsByBreadId}
          draggingBreadId={catalogDrag?.breadId ?? null}
          onAddBread={handleAddBread}
          onRemoveBread={handleRemoveBread}
          onStartCatalogDrag={handleStartCatalogDrag}
        />

        {/* Tray status bar + 2D wooden tray */}
        <section
          aria-label="Nampan kayu pilihanmu"
          className="mt-4 sm:mt-5 pb-4"
        >
          <div className="max-w-2xl mx-auto px-4 sm:px-6 mb-2 flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-[#6D4C38] tabular-nums-crisp">
              {totalItems === 0
                ? 'Nampanmu masih kosong.'
                : `Nampanmu berisi ${totalItems} roti hangat.`}
            </p>

            {totalItems > 0 ? (
              <button
                type="button"
                onClick={handleClearTray}
                className="text-xs font-semibold text-[#8C5A3C] hover:text-[#3B2314] underline underline-offset-4 decoration-[#3B2314]/25 hover:decoration-[#3B2314] transition-colors cursor-pointer"
              >
                Kosongkan
              </button>
            ) : null}
          </div>

          <WoodenTray2D
            instances={trayItems}
            exitingIds={exitingIds}
            activeTotalCount={totalItems}
            traySurfaceRef={traySurfaceRef}
            isCatalogDropOver={Boolean(catalogDrag?.isOverTray)}
            catalogDraggingBreadName={
              catalogDrag ? BREAD_BY_ID[catalogDrag.breadId].name : null
            }
            onRequestRemove={handleRequestRemoveInstance}
            onFinishRemove={handleFinishRemoveInstance}
            onMoveInstance={handleMoveInstance}
          />
        </section>
      </main>

      {/* Floating drag ghost overlay */}
      {catalogDrag ? (
        <div
          aria-hidden="true"
          style={{
            left: catalogDrag.clientX,
            top: catalogDrag.clientY,
            transform: 'translate(-50%, -50%) rotate(-6deg)',
          }}
          className="fixed pointer-events-none z-50"
        >
          <img
            src={BREAD_BY_ID[catalogDrag.breadId].image}
            alt=""
            draggable={false}
            className="w-24 h-24 object-contain drop-shadow-[0_18px_22px_rgba(59,35,20,0.34)]"
          />
        </div>
      ) : null}

      {/* Floating bottom CTA bar */}
      {totalItems > 0 ? (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md pointer-events-none">
          <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-full bg-[#3B2314] text-[#F6EFE2] pl-5 pr-2 py-2 shadow-[0_14px_34px_rgba(59,35,20,0.3)] border border-[#F6EFE2]/12">
            <p className="text-xs sm:text-sm font-semibold tabular-nums-crisp truncate">
              {totalItems} roti · {formatRupiah(totalPrice)}
            </p>
            <button
              type="button"
              onClick={() => setIsCheckoutOpen(true)}
              className="shrink-0 px-4 py-2 rounded-full bg-[#F6EFE2] text-[#3B2314] text-xs sm:text-sm font-bold hover:bg-white active:scale-[0.98] transition-all cursor-pointer"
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
