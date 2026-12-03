import { useState } from 'react'
import type { RefObject } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { BakeryTray3D } from './BakeryTray3D'
import type { BreadDragStatus, CameraPresetRequest } from './BakeryTray3D'
import { TRAY_SLOTS_3D, getBreadById } from './breadCatalog'
import type { CameraPreset, TrayItem } from './breadCatalog'

interface WoodenTray3DCanvasProps {
  trayItems: readonly TrayItem[]
  selectedInstanceId: string | null
  onSelectItem: (instanceId: string | null) => void
  onLiftSelected: (instanceId: string) => void
  onMoveItem: (instanceId: string, pos: [number, number]) => void
  canvasContainerRef: RefObject<HTMLDivElement | null>
  isCatalogDropOver: boolean
  catalogDraggingBreadName: string | null
  catalogDragNdc: { x: number; y: number } | null
  projectedDropPosRef: RefObject<[number, number] | null>
}

const PRESET_BUTTONS: readonly { id: CameraPreset; label: string }[] = [
  { id: 'hero', label: '3/4' },
  { id: 'top', label: 'Atas' },
  { id: 'closeup', label: 'Dekat' },
]

export default function WoodenTray3DCanvas({
  trayItems,
  selectedInstanceId,
  onSelectItem,
  onLiftSelected,
  onMoveItem,
  canvasContainerRef,
  isCatalogDropOver,
  catalogDraggingBreadName,
  catalogDragNdc,
  projectedDropPosRef,
}: WoodenTray3DCanvasProps) {
  const [presetRequest, setPresetRequest] = useState<CameraPresetRequest>({
    preset: 'hero',
    seq: 0,
  })
  const [breadDragState, setBreadDragState] = useState<BreadDragStatus | null>(
    null,
  )

  const overflowCount = Math.max(0, trayItems.length - TRAY_SLOTS_3D.length)
  const selectedItem =
    selectedInstanceId !== null
      ? trayItems.find((item) => item.instanceId === selectedInstanceId)
      : undefined
  const selectedBread = selectedItem
    ? getBreadById(selectedItem.breadId)
    : undefined

  const handleSelectPreset = (preset: CameraPreset) => {
    setPresetRequest((prev) => ({
      preset,
      seq: prev.seq + 1,
    }))
  }

  const borderRingClass = breadDragState?.isOutside
    ? 'border-[#C84331] ring-3 ring-[#C84331]/75'
    : isCatalogDropOver
      ? 'border-[#D97736] ring-3 ring-[#D97736]/75'
      : 'border-[#E4D1B8]'

  return (
    <div
      ref={canvasContainerRef}
      className={`relative h-[340px] w-full overflow-hidden rounded-3xl border bg-[#F6EFE2] shadow-[0_14px_38px_-16px_rgba(59,35,20,0.22)] sm:h-[400px] ${borderRingClass}`}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 3.55, 3.85], fov: 36 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onPointerMissed={() => onSelectItem(null)}
      >
        <BakeryTray3D
          trayItems={trayItems}
          selectedInstanceId={selectedInstanceId}
          onSelectItem={onSelectItem}
          presetRequest={presetRequest}
          catalogDragNdc={catalogDragNdc}
          projectedDropPosRef={projectedDropPosRef}
          onMoveItem={onMoveItem}
          onLiftItem={onLiftSelected}
          onBreadDragStateChange={setBreadDragState}
        />
      </Canvas>

      {/* Top-left hint + overflow badge */}
      <div className="pointer-events-none absolute left-3.5 top-3.5 flex flex-wrap items-center gap-2 sm:left-4 sm:top-4">
        <span className="rounded-full border border-[#DFCBB3] bg-[#FFFDF9]/90 px-3 py-1 text-[11px] font-semibold text-[#6E4C37] shadow-xs backdrop-blur-xs">
          Geser nampan putar 3D · Seret roti untuk pindah
        </span>

        {overflowCount > 0 && (
          <span className="rounded-full bg-[#D97736] px-2.5 py-1 text-[11px] font-bold text-[#FFFDF9] shadow-xs">
            +{overflowCount} lainnya
          </span>
        )}
      </div>

      {/* Top-right camera preset pills (NO CSS transitions so active colors switch instantaneously) */}
      <div
        role="group"
        aria-label="Sudut kamera nampan 3D"
        className="absolute right-3.5 top-3.5 flex items-center gap-1 rounded-full border border-[#DFCBB3] bg-[#FFFDF9]/90 p-1 shadow-xs backdrop-blur-xs sm:right-4 sm:top-4"
      >
        {PRESET_BUTTONS.map((btn) => {
          const isActive = presetRequest.preset === btn.id
          return (
            <button
              key={btn.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleSelectPreset(btn.id)}
              className={
                isActive
                  ? 'cursor-pointer rounded-full bg-[#3B2314] px-3 py-1 text-xs font-bold text-[#FFFDF9]'
                  : 'cursor-pointer rounded-full px-3 py-1 text-xs font-semibold text-[#6E4C37] hover:text-[#3B2314]'
              }
            >
              {btn.label}
            </button>
          )
        })}
      </div>

      {/* Bottom status / selected bread pill */}
      {isCatalogDropOver && catalogDraggingBreadName ? (
        <div className="pointer-events-none absolute bottom-3.5 left-1/2 -translate-x-1/2 rounded-full bg-[#D97736] px-4 py-1.5 text-center text-xs font-bold text-[#FFFDF9] shadow-md sm:bottom-4 sm:text-sm">
          Lepas untuk menjatuhkan {catalogDraggingBreadName} ke nampan 3D
        </div>
      ) : breadDragState ? (
        <div
          className={`pointer-events-none absolute bottom-3.5 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-center text-xs font-bold text-[#FFFDF9] shadow-md sm:bottom-4 sm:text-sm ${
            breadDragState.isOutside ? 'bg-[#C84331]' : 'bg-[#3B2314]'
          }`}
        >
          {breadDragState.isOutside
            ? `Lepas di luar nampan untuk mengangkat ${breadDragState.breadName}`
            : `Geser ${breadDragState.breadName} ke posisi yang diinginkan`}
        </div>
      ) : selectedItem && selectedBread ? (
        <div className="absolute bottom-3.5 left-1/2 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-[#DFCBB3] bg-[#FFFDF9]/95 py-1.5 pl-3.5 pr-1.5 shadow-md backdrop-blur-xs sm:bottom-4">
          <span className="max-w-[11rem] truncate text-xs font-bold text-[#3B2314] sm:max-w-xs sm:text-sm">
            {selectedBread.name}
          </span>
          <button
            type="button"
            onClick={() => onLiftSelected(selectedItem.instanceId)}
            className="cursor-pointer rounded-full bg-[#D97736] px-3 py-1 text-xs font-bold text-[#FFFDF9] hover:bg-[#C36527]"
          >
            Angkat
          </button>
        </div>
      ) : null}
    </div>
  )
}
