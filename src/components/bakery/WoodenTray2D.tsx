import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import gsap from 'gsap'
import { BREAD_BY_ID, TRAY_SLOTS_2D } from './breadCatalog'
import type { TrayItemInstance } from './breadCatalog'

interface WoodenTray2DProps {
  instances: readonly TrayItemInstance[]
  exitingIds: ReadonlySet<string>
  activeTotalCount: number
  traySurfaceRef: RefObject<HTMLDivElement | null>
  isCatalogDropOver: boolean
  catalogDraggingBreadName: string | null
  onRequestRemove: (instanceId: string) => void
  onFinishRemove: (instanceId: string) => void
  onMoveInstance: (
    instanceId: string,
    xPercent: number,
    yPercent: number,
  ) => void
}

interface ActiveTrayDrag {
  instanceId: string
  xPercent: number
  yPercent: number
  isOutside: boolean
}

interface PendingTrayDragMeta {
  instanceId: string
  pointerId: number
  startX: number
  startY: number
  initialXPercent: number
  initialYPercent: number
  isDragging: boolean
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function WoodenTray2D({
  instances,
  exitingIds,
  activeTotalCount,
  traySurfaceRef,
  isCatalogDropOver,
  catalogDraggingBreadName,
  onRequestRemove,
  onFinishRemove,
  onMoveInstance,
}: WoodenTray2DProps) {
  'use no memo'

  const containerRef = useRef<HTMLDivElement | null>(null)
  const trayRef = useRef<HTMLDivElement | null>(null)
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const animatedEnterIdsRef = useRef<Set<string>>(new Set())
  const startedExitIdsRef = useRef<Set<string>>(new Set())
  const didDragRef = useRef(false)
  const dragMetaRef = useRef<PendingTrayDragMeta | null>(null)
  const dragCleanupRef = useRef<(() => void) | null>(null)

  const onFinishRemoveRef = useRef(onFinishRemove)
  onFinishRemoveRef.current = onFinishRemove
  const onRequestRemoveRef = useRef(onRequestRemove)
  onRequestRemoveRef.current = onRequestRemove
  const onMoveInstanceRef = useRef(onMoveInstance)
  onMoveInstanceRef.current = onMoveInstance

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [activeDrag, setActiveDrag] = useState<ActiveTrayDrag | null>(null)

  const visibleInstances = instances.slice(0, 12)
  const visibleActiveCount = visibleInstances.filter(
    (item) => !exitingIds.has(item.instanceId),
  ).length
  const overflowCount = Math.max(0, activeTotalCount - visibleActiveCount)

  const selectedInstance =
    selectedId !== null
      ? (visibleInstances.find(
          (item) =>
            item.instanceId === selectedId && !exitingIds.has(item.instanceId),
        ) ?? null)
      : null

  const setTrayElementRef = (node: HTMLDivElement | null): void => {
    trayRef.current = node
    traySurfaceRef.current = node
  }

  const setItemMotionRef = (
    instanceId: string,
    node: HTMLDivElement | null,
  ): void => {
    if (node) {
      itemRefs.current.set(instanceId, node)
    } else {
      itemRefs.current.delete(instanceId)
    }
  }

  // Cleanup all GSAP tweens and active drag listeners on unmount
  useEffect(() => {
    const refsMap = itemRefs.current
    const enterSet = animatedEnterIdsRef.current
    const exitSet = startedExitIdsRef.current
    const trayEl = trayRef.current

    return () => {
      dragCleanupRef.current?.()
      if (trayEl) {
        gsap.killTweensOf(trayEl)
        gsap.set(trayEl, { clearProps: 'transform' })
      }
      for (const el of refsMap.values()) {
        gsap.killTweensOf(el)
        gsap.set(el, { clearProps: 'transform,opacity' })
      }
      enterSet.clear()
      exitSet.clear()
    }
  }, [])

  // Handle newly added items & exiting items with GSAP
  useEffect(() => {
    const currentVisible = instances.slice(0, 12)
    const currentVisibleIds = new Set(
      currentVisible.map((item) => item.instanceId),
    )

    for (const seenId of animatedEnterIdsRef.current) {
      if (!currentVisibleIds.has(seenId)) {
        animatedEnterIdsRef.current.delete(seenId)
      }
    }
    for (const exitId of startedExitIdsRef.current) {
      if (!currentVisibleIds.has(exitId)) {
        startedExitIdsRef.current.delete(exitId)
      }
    }

    let addedAny = false

    for (const item of currentVisible) {
      const el = itemRefs.current.get(item.instanceId)
      const isExiting = exitingIds.has(item.instanceId)

      if (isExiting) {
        if (!startedExitIdsRef.current.has(item.instanceId)) {
          startedExitIdsRef.current.add(item.instanceId)
          if (!el) {
            onFinishRemoveRef.current(item.instanceId)
            continue
          }
          gsap.killTweensOf(el)
          gsap.set(el, { scaleX: 1, scaleY: 1 })
          gsap.to(el, {
            y: -36,
            scale: 0.65,
            opacity: 0,
            duration: 0.22,
            ease: 'power2.in',
            overwrite: true,
            onComplete: () => {
              onFinishRemoveRef.current(item.instanceId)
            },
          })
        }
        continue
      }

      if (!animatedEnterIdsRef.current.has(item.instanceId)) {
        animatedEnterIdsRef.current.add(item.instanceId)
        if (el) {
          addedAny = true
          gsap.killTweensOf(el)
          gsap.fromTo(
            el,
            { y: -68, scale: 1.22, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.58,
              ease: 'bounce.out',
              overwrite: 'auto',
            },
          )
        }
      }
    }

    if (addedAny && trayRef.current) {
      const trayEl = trayRef.current
      gsap.killTweensOf(trayEl)
      gsap.fromTo(
        trayEl,
        { scale: 1 },
        {
          scale: 0.992,
          duration: 0.11,
          yoyo: true,
          repeat: 1,
          delay: 0.18,
          ease: 'power1.out',
          overwrite: 'auto',
        },
      )
    }
  }, [instances, exitingIds])

  // Dismiss floating selection badge on outside click or Escape
  useEffect(() => {
    if (!selectedInstance) {
      return
    }

    const handlePointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (
        target instanceof Element &&
        !target.closest('[data-tray-interactive="true"]')
      ) {
        setSelectedId(null)
      }
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setSelectedId(null)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [selectedInstance])

  const getSlotCoordinates = (instance: TrayItemInstance) => {
    const slot = TRAY_SLOTS_2D[instance.slotIndex % TRAY_SLOTS_2D.length]
    if (
      instance.customXPercent !== undefined &&
      instance.customYPercent !== undefined
    ) {
      return {
        scale: 1,
        xPercent: clamp(instance.customXPercent, 18, 82),
        yPercent: clamp(instance.customYPercent, 25, 74),
        rotation: instance.rotationDeg,
        zIndex: 25,
      }
    }

    const xPercent = clamp(slot.xPercent + instance.jitterX, 20, 80)
    const yPercent = clamp(slot.yPercent + instance.jitterY, 28, 72)
    const rotation = slot.baseRotation + instance.rotationDeg
    return {
      scale: slot.scale,
      xPercent,
      yPercent,
      rotation,
      zIndex: slot.zIndex,
    }
  }

  const handleBreadPointerDown = (
    instance: TrayItemInstance,
    event: ReactPointerEvent<HTMLButtonElement>,
  ): void => {
    if (exitingIds.has(instance.instanceId)) {
      return
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }

    dragCleanupRef.current?.()
    didDragRef.current = false

    if (event.pointerType === 'mouse') {
      event.preventDefault()
    }

    const initial = getSlotCoordinates(instance)
    dragMetaRef.current = {
      instanceId: instance.instanceId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      initialXPercent: initial.xPercent,
      initialYPercent: initial.yPercent,
      isDragging: false,
    }

    const previousUserSelect = document.body.style.userSelect
    let appliedUserSelect = false

    const computeDragMetrics = (clientX: number, clientY: number) => {
      const meta = dragMetaRef.current
      const rect = trayRef.current?.getBoundingClientRect()
      if (!meta || !rect || rect.width === 0 || rect.height === 0) {
        return null
      }

      const dx = clientX - meta.startX
      const dy = clientY - meta.startY
      const rawX = meta.initialXPercent + (dx / rect.width) * 100
      const rawY = meta.initialYPercent + (dy / rect.height) * 100
      const margin = 16
      const isOutside =
        clientX < rect.left - margin ||
        clientX > rect.right + margin ||
        clientY < rect.top - margin ||
        clientY > rect.bottom + margin

      return {
        xPercent: isOutside ? rawX : clamp(rawX, 18, 82),
        yPercent: isOutside ? rawY : clamp(rawY, 25, 74),
        clampedX: clamp(rawX, 18, 82),
        clampedY: clamp(rawY, 25, 74),
        isOutside,
      }
    }

    const cleanup = (): void => {
      window.removeEventListener('pointermove', handleWindowPointerMove)
      window.removeEventListener('pointerup', handleWindowPointerUp)
      window.removeEventListener('pointercancel', handleWindowPointerCancel)
      if (appliedUserSelect) {
        document.body.style.userSelect = previousUserSelect
        appliedUserSelect = false
      }
      dragMetaRef.current = null
      dragCleanupRef.current = null
      setActiveDrag(null)
    }

    const handleWindowPointerMove = (moveEvent: PointerEvent): void => {
      const meta = dragMetaRef.current
      if (!meta || moveEvent.pointerId !== meta.pointerId) {
        return
      }

      const dx = moveEvent.clientX - meta.startX
      const dy = moveEvent.clientY - meta.startY

      if (!meta.isDragging) {
        if (Math.hypot(dx, dy) <= 7) {
          return
        }
        meta.isDragging = true
        didDragRef.current = true
        setSelectedId(null)
        appliedUserSelect = true
        document.body.style.userSelect = 'none'
      }

      const metrics = computeDragMetrics(moveEvent.clientX, moveEvent.clientY)
      if (!metrics) {
        return
      }

      setActiveDrag({
        instanceId: meta.instanceId,
        xPercent: metrics.xPercent,
        yPercent: metrics.yPercent,
        isOutside: metrics.isOutside,
      })
    }

    const handleWindowPointerUp = (upEvent: PointerEvent): void => {
      const meta = dragMetaRef.current
      if (!meta || upEvent.pointerId !== meta.pointerId) {
        return
      }

      const wasDragging = meta.isDragging
      const draggedId = meta.instanceId
      const metrics = wasDragging
        ? computeDragMetrics(upEvent.clientX, upEvent.clientY)
        : null

      cleanup()

      if (wasDragging && metrics) {
        if (metrics.isOutside) {
          onRequestRemoveRef.current(draggedId)
        } else {
          onMoveInstanceRef.current(
            draggedId,
            metrics.clampedX,
            metrics.clampedY,
          )
          const el = itemRefs.current.get(draggedId)
          if (el) {
            gsap.killTweensOf(el)
            gsap.fromTo(
              el,
              { scale: 1.08 },
              {
                scale: 1,
                duration: 0.28,
                ease: 'back.out(2)',
                overwrite: 'auto',
              },
            )
          }
        }
      }
    }

    const handleWindowPointerCancel = (cancelEvent: PointerEvent): void => {
      const meta = dragMetaRef.current
      if (!meta || cancelEvent.pointerId !== meta.pointerId) {
        return
      }
      cleanup()
    }

    dragCleanupRef.current = cleanup
    window.addEventListener('pointermove', handleWindowPointerMove)
    window.addEventListener('pointerup', handleWindowPointerUp)
    window.addEventListener('pointercancel', handleWindowPointerCancel)
  }

  const handleBreadClick = (instanceId: string): void => {
    if (didDragRef.current) {
      didDragRef.current = false
      return
    }
    if (exitingIds.has(instanceId)) {
      return
    }

    const el = itemRefs.current.get(instanceId)
    if (el) {
      gsap.killTweensOf(el)
      gsap.set(el, { y: 0, opacity: 1, scale: 1 })
      gsap
        .timeline()
        .to(el, {
          scaleX: 1.14,
          scaleY: 0.86,
          duration: 0.09,
          ease: 'power2.out',
        })
        .to(el, {
          scaleX: 0.96,
          scaleY: 1.05,
          duration: 0.1,
          ease: 'power1.inOut',
        })
        .to(el, {
          scaleX: 1,
          scaleY: 1,
          duration: 0.14,
          ease: 'back.out(2)',
        })
    }

    setSelectedId(instanceId)
  }

  const handleAngkatClick = (instanceId: string): void => {
    setSelectedId(null)
    onRequestRemove(instanceId)
  }

  let badgeLeft = 50
  let badgeTop = 50
  if (selectedInstance) {
    const coords = getSlotCoordinates(selectedInstance)
    badgeLeft = clamp(coords.xPercent, 24, 76)
    badgeTop =
      coords.yPercent < 46 ? coords.yPercent + 16 : coords.yPercent - 17
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-2xl mx-auto px-3 sm:px-4 select-none"
    >
      <div
        ref={setTrayElementRef}
        className={`relative w-full aspect-[1033/665] will-change-transform rounded-2xl transition-shadow duration-150 ${
          isCatalogDropOver
            ? 'ring-2 ring-[#D97736]/80 shadow-[0_0_28px_rgba(217,119,54,0.25)]'
            : ''
        }`}
      >
        <img
          src="/bakery/wooden-tray.png"
          alt="Nampan kayu Roti Hangat"
          draggable={false}
          className="w-full h-full object-contain drop-shadow-[0_22px_34px_rgba(59,35,20,0.24)]"
        />

        {instances.length === 0 ? (
          <div
            aria-live="polite"
            className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center pointer-events-none"
          >
            <p className="font-serif-display text-base sm:text-xl font-semibold text-[#4A2B16]/55 [text-shadow:0_1px_0_rgba(255,238,209,0.45)]">
              Nampanmu masih kosong
            </p>
            <p className="mt-1 text-xs sm:text-sm font-medium text-[#4A2B16]/45 [text-shadow:0_1px_0_rgba(255,238,209,0.4)]">
              Tekan + atau seret roti ke sini
            </p>
          </div>
        ) : null}

        {isCatalogDropOver && catalogDraggingBreadName ? (
          <div
            aria-live="polite"
            className="absolute top-3 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-[#3B2314]/92 text-[#F6EFE2] text-xs font-semibold shadow-md whitespace-nowrap pointer-events-none"
          >
            Lepas untuk menaruh {catalogDraggingBreadName}
          </div>
        ) : null}

        {activeDrag?.isOutside ? (
          <div
            role="status"
            className="absolute top-3 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full bg-[#9F2E1E]/92 text-[#FFF8F5] text-xs font-semibold shadow-md whitespace-nowrap pointer-events-none"
          >
            Lepas di luar nampan untuk mengangkat
          </div>
        ) : null}

        {visibleInstances.map((instance) => {
          const bread = BREAD_BY_ID[instance.breadId]
          const coords = getSlotCoordinates(instance)
          const isSelected =
            selectedInstance?.instanceId === instance.instanceId
          const isExiting = exitingIds.has(instance.instanceId)
          const isDraggingThis = activeDrag?.instanceId === instance.instanceId

          const displayX = isDraggingThis
            ? activeDrag.xPercent
            : coords.xPercent
          const displayY = isDraggingThis
            ? activeDrag.yPercent
            : coords.yPercent
          const displayScale = isDraggingThis
            ? coords.scale * 1.08
            : coords.scale
          const displayZIndex = isDraggingThis
            ? 60
            : isSelected
              ? 42
              : coords.zIndex

          return (
            <div
              key={instance.instanceId}
              style={{
                left: `${displayX}%`,
                top: `${displayY}%`,
                width: `${bread.trayWidthPercent}%`,
                zIndex: displayZIndex,
                opacity: isDraggingThis && activeDrag.isOutside ? 0.72 : 1,
                transform: `translate(-50%, -50%) scale(${displayScale}) rotate(${coords.rotation}deg)`,
              }}
              className="absolute pointer-events-none"
            >
              <div
                ref={(node) => setItemMotionRef(instance.instanceId, node)}
                className="w-full will-change-transform"
              >
                <button
                  type="button"
                  data-tray-interactive="true"
                  disabled={isExiting}
                  onPointerDown={(event) =>
                    handleBreadPointerDown(instance, event)
                  }
                  onClick={() => handleBreadClick(instance.instanceId)}
                  aria-label={`${bread.name} di nampan — seret untuk atur posisi atau ketuk untuk angkat`}
                  className={`pointer-events-auto relative block w-full touch-none focus:outline-none group ${
                    isDraggingThis
                      ? 'cursor-grabbing'
                      : 'cursor-grab active:cursor-grabbing'
                  } ${
                    isSelected
                      ? 'drop-shadow-[0_0_12px_rgba(255,244,214,0.8)]'
                      : ''
                  }`}
                >
                  <img
                    src={bread.image}
                    alt={bread.name}
                    draggable={false}
                    className={`w-full h-auto object-contain transition-transform duration-150 ${
                      isDraggingThis
                        ? 'drop-shadow-[0_18px_20px_rgba(42,20,7,0.52)]'
                        : 'drop-shadow-[0_10px_12px_rgba(42,20,7,0.45)] group-hover:scale-[1.03]'
                    }`}
                  />
                </button>
              </div>
            </div>
          )
        })}

        {overflowCount > 0 ? (
          <div
            aria-label={`Dan ${overflowCount} roti lainnya`}
            className="absolute bottom-[13%] right-[11%] z-40 px-2.5 py-1 rounded-full bg-[#3B2314]/88 text-[#F6EFE2] text-xs font-semibold tabular-nums-crisp shadow-md pointer-events-none"
          >
            +{overflowCount} lainnya
          </div>
        ) : null}

        {selectedInstance ? (
          <div
            role="status"
            data-tray-interactive="true"
            style={{
              left: `${badgeLeft}%`,
              top: `${badgeTop}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="absolute z-50 flex items-center gap-2 rounded-full bg-[#FFFDF9]/95 backdrop-blur-sm border border-[#3B2314]/15 pl-3.5 pr-1.5 py-1.5 shadow-[0_10px_26px_rgba(59,35,20,0.24)] whitespace-nowrap"
          >
            <span className="text-xs sm:text-[13px] font-semibold text-[#3B2314]">
              {BREAD_BY_ID[selectedInstance.breadId].name}
            </span>
            <button
              type="button"
              onClick={() => handleAngkatClick(selectedInstance.instanceId)}
              className="px-2.5 py-1 rounded-full bg-[#3B2314] text-[#F6EFE2] text-xs font-semibold hover:bg-[#53331E] active:scale-95 transition-all cursor-pointer"
            >
              Angkat
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}
