import { useCallback, useEffect, useRef, useState } from 'react'
import type { ComponentRef, RefObject } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { useFrame, useThree } from '@react-three/fiber'
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
} from '@react-three/drei'
import gsap from 'gsap'
import * as THREE from 'three'
import { createBakeryTextureSet } from './bakeryTextures'
import type { BakeryTextureSet } from './bakeryTextures'
import { buildBreadGroup, disposeBreadGroup } from './breadGeometries'
import { TRAY_SLOTS_3D, getBreadById } from './breadCatalog'
import type { CameraPreset, TrayItem } from './breadCatalog'

export const TRAY_SURFACE_Y = 0.08

export interface CameraPresetRequest {
  preset: CameraPreset
  seq: number
}

export interface BreadDragStatus {
  breadName: string
  isOutside: boolean
}

interface BakeryTray3DProps {
  trayItems: readonly TrayItem[]
  selectedInstanceId: string | null
  onSelectItem: (instanceId: string | null) => void
  presetRequest: CameraPresetRequest
  catalogDragNdc: { x: number; y: number } | null
  projectedDropPosRef: RefObject<[number, number] | null>
  onMoveItem: (instanceId: string, pos: [number, number]) => void
  onLiftItem: (instanceId: string) => void
  onBreadDragStateChange: (state: BreadDragStatus | null) => void
}

const CAMERA_TARGETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  hero: { pos: [0, 3.55, 3.85], target: [0, 0.12, 0] },
  top: { pos: [0, 5.15, 0.45], target: [0, 0.08, 0] },
  closeup: { pos: [1.55, 1.95, 2.25], target: [0, 0.18, 0] },
}

function normalizeExtrudedUv(
  geometry: THREE.BufferGeometry,
  scale: number,
): void {
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale)
  }
  uv.needsUpdate = true
}

function buildRailGeometry(
  length: number,
  outerExtent: number,
  innerBottomExtent: number,
  innerTopExtent: number,
): THREE.ExtrudeGeometry {
  const profile = new THREE.Shape()
  profile.moveTo(innerBottomExtent, 0.02)
  profile.lineTo(outerExtent, 0.02)
  profile.lineTo(outerExtent, 0.225)
  profile.lineTo(innerTopExtent, 0.225)
  profile.lineTo(innerBottomExtent, 0.075)
  profile.closePath()

  const geo = new THREE.ExtrudeGeometry(profile, {
    depth: length,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 3,
    curveSegments: 8,
  })
  geo.translate(0, 0, -length * 0.5)
  normalizeExtrudedUv(geo, 0.35)
  return geo
}

function buildWoodenTrayGroup(textures: BakeryTextureSet): THREE.Group {
  const group = new THREE.Group()

  const oakMat = new THREE.MeshStandardMaterial({
    map: textures.woodAlbedo,
    roughnessMap: textures.woodRoughness,
    bumpMap: textures.woodBump,
    bumpScale: 0.012,
    roughness: 0.68,
    metalness: 0.02,
  })

  const undersideMat = new THREE.MeshStandardMaterial({
    map: textures.woodAlbedo,
    roughnessMap: textures.woodRoughness,
    color: '#B87C44',
    roughness: 0.78,
    metalness: 0.02,
  })

  // Recessed oak base plate (top exactly at TRAY_SURFACE_Y = 0.08)
  const baseGeo = new THREE.BoxGeometry(3.84, 0.08, 2.44)
  const baseMesh = new THREE.Mesh(baseGeo, oakMat)
  baseMesh.position.set(0, 0.04, 0)
  group.add(baseMesh)

  // Warm thin underside lip (bottom at y = -0.02 to meet ContactShadows)
  const lipGeo = new THREE.BoxGeometry(3.9, 0.02, 2.5)
  const lipMesh = new THREE.Mesh(lipGeo, undersideMat)
  lipMesh.position.set(0, -0.01, 0)
  group.add(lipMesh)

  // 4 inward-beveled raised rim rails
  const frontRailGeo = buildRailGeometry(3.66, 1.336, 1.125, 1.205)
  frontRailGeo.rotateY(-Math.PI * 0.5)
  const frontRail = new THREE.Mesh(frontRailGeo, oakMat)
  group.add(frontRail)

  const backRailGeo = buildRailGeometry(3.66, 1.336, 1.125, 1.205)
  backRailGeo.rotateY(Math.PI * 0.5)
  const backRail = new THREE.Mesh(backRailGeo, oakMat)
  group.add(backRail)

  const rightRailGeo = buildRailGeometry(2.26, 2.036, 1.775, 1.86)
  const rightRail = new THREE.Mesh(rightRailGeo, oakMat)
  group.add(rightRail)

  const leftRailGeo = buildRailGeometry(2.26, 2.036, 1.775, 1.86)
  leftRailGeo.rotateY(Math.PI)
  const leftRail = new THREE.Mesh(leftRailGeo, oakMat)
  group.add(leftRail)

  // 4 rounded outer corner fillets
  const cornerProfile = [
    new THREE.Vector2(0.01, 0.006),
    new THREE.Vector2(0.162, 0.006),
    new THREE.Vector2(0.17, 0.025),
    new THREE.Vector2(0.17, 0.222),
    new THREE.Vector2(0.155, 0.239),
    new THREE.Vector2(0.01, 0.239),
  ]
  const cornerGeo = new THREE.LatheGeometry(cornerProfile, 24)
  const cornerCoords: readonly [number, number][] = [
    [-1.88, -1.18],
    [1.88, -1.18],
    [-1.88, 1.18],
    [1.88, 1.18],
  ]
  for (const [cx, cz] of cornerCoords) {
    const corner = new THREE.Mesh(cornerGeo, oakMat)
    corner.position.set(cx, 0, cz)
    group.add(corner)
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true
      obj.receiveShadow = true
    }
  })

  return group
}

function disposeGroupResources(group: THREE.Group): void {
  const geos = new Set<THREE.BufferGeometry>()
  const mats = new Set<THREE.Material>()

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      geos.add(obj.geometry)
      if (Array.isArray(obj.material)) {
        for (const mat of obj.material) {
          mats.add(mat)
        }
      } else {
        mats.add(obj.material)
      }
    }
  })

  for (const geo of geos) {
    geo.dispose()
  }
  for (const mat of mats) {
    mat.dispose()
  }
}

function CatalogDropTarget({
  catalogDragNdc,
  projectedDropPosRef,
}: {
  catalogDragNdc: { x: number; y: number } | null
  projectedDropPosRef: RefObject<[number, number] | null>
}) {
  'use no memo'

  const ringGroupRef = useRef<THREE.Group>(null)
  const raycasterRef = useRef(new THREE.Raycaster())
  const ndcVecRef = useRef(new THREE.Vector2())
  const trayPlaneRef = useRef(
    new THREE.Plane(new THREE.Vector3(0, 1, 0), -TRAY_SURFACE_Y),
  )
  const hitVecRef = useRef(new THREE.Vector3())
  const { camera } = useThree()

  const syncProjection = useCallback(
    (ndc: { x: number; y: number } | null) => {
      const ringGroup = ringGroupRef.current
      if (!ndc) {
        projectedDropPosRef.current = null
        if (ringGroup) {
          ringGroup.visible = false
        }
        return
      }

      ndcVecRef.current.set(ndc.x, ndc.y)
      raycasterRef.current.setFromCamera(ndcVecRef.current, camera)
      const hit = raycasterRef.current.ray.intersectPlane(
        trayPlaneRef.current,
        hitVecRef.current,
      )

      if (!hit) {
        projectedDropPosRef.current = null
        if (ringGroup) {
          ringGroup.visible = false
        }
        return
      }

      const clampedX = Math.max(-1.42, Math.min(1.42, hit.x))
      const clampedZ = Math.max(-0.82, Math.min(0.82, hit.z))
      projectedDropPosRef.current = [clampedX, clampedZ]

      if (ringGroup) {
        ringGroup.position.set(clampedX, TRAY_SURFACE_Y + 0.008, clampedZ)
        ringGroup.visible = true
      }
    },
    [camera, projectedDropPosRef],
  )

  useEffect(() => {
    syncProjection(catalogDragNdc)
  }, [catalogDragNdc, syncProjection])

  useFrame((state) => {
    syncProjection(catalogDragNdc)
    const ringGroup = ringGroupRef.current
    if (ringGroup && ringGroup.visible) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 7) * 0.06
      ringGroup.scale.set(pulse, 1, pulse)
    }
  })

  return (
    <group ref={ringGroupRef} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.26, 0.34, 36]} />
        <meshBasicMaterial
          color="#D97736"
          transparent
          opacity={0.88}
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.25, 36]} />
        <meshBasicMaterial
          color="#D97736"
          transparent
          opacity={0.18}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

function WoodenTrayMesh({
  textures,
  isEmpty,
  onClearSelection,
}: {
  textures: BakeryTextureSet
  isEmpty: boolean
  onClearSelection: () => void
}) {
  'use no memo'

  const [trayGroup, setTrayGroup] = useState<THREE.Group | null>(null)

  useEffect(() => {
    const built = buildWoodenTrayGroup(textures)
    setTrayGroup(built)
    return () => {
      disposeGroupResources(built)
    }
  }, [textures])

  return (
    <group
      onClick={(event) => {
        event.stopPropagation()
        onClearSelection()
      }}
    >
      {trayGroup && <primitive object={trayGroup} />}

      {isEmpty && (
        <mesh
          position={[0, TRAY_SURFACE_Y + 0.003, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[2.55, 1.28]} />
          <meshStandardMaterial
            map={textures.emptyTrayText}
            transparent
            depthWrite={false}
            roughness={0.9}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}
    </group>
  )
}

function BreadSlot3D({
  item,
  textures,
  isSelected,
  isBeingDragged,
  onSelectItem,
  onTrayImpact,
  onMoveItem,
  onLiftItem,
  onBreadDragStart,
  onBreadDragEnd,
  onBreadDragStateChange,
  orbitControlsRef,
}: {
  item: TrayItem
  textures: BakeryTextureSet
  isSelected: boolean
  isBeingDragged: boolean
  onSelectItem: (instanceId: string) => void
  onTrayImpact: () => void
  onMoveItem: (instanceId: string, pos: [number, number]) => void
  onLiftItem: (instanceId: string) => void
  onBreadDragStart: (instanceId: string) => void
  onBreadDragEnd: (instanceId: string) => void
  onBreadDragStateChange: (state: BreadDragStatus | null) => void
  orbitControlsRef: RefObject<ComponentRef<typeof OrbitControls> | null>
}) {
  'use no memo'

  const outerGroupRef = useRef<THREE.Group>(null)
  const animRef = useRef<THREE.Group>(null)
  const dragRingRef = useRef<THREE.Group>(null)
  const dragOuterMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const dragInnerMatRef = useRef<THREE.MeshBasicMaterial>(null)

  const isDraggingRef = useRef(false)
  const didDragRef = useRef(false)
  const dragCleanupRef = useRef<(() => void) | null>(null)

  const [breadGroup, setBreadGroup] = useState<THREE.Group | null>(null)
  const { camera, gl } = useThree()

  const defaultSlot = TRAY_SLOTS_3D[item.slotIndex % TRAY_SLOTS_3D.length]
  const [slotX, yOffset, slotZ, baseRotY] = item.customPos
    ? [item.customPos[0], 0, item.customPos[1], defaultSlot[3]]
    : defaultSlot
  const targetY = TRAY_SURFACE_Y + yOffset

  const targetYRef = useRef(targetY)
  targetYRef.current = targetY

  // Sync outer group position cleanly without overwriting active pointer drag coordinates
  useEffect(() => {
    if (isDraggingRef.current || !outerGroupRef.current) return
    outerGroupRef.current.position.set(slotX, targetY, slotZ)
    outerGroupRef.current.rotation.set(0, baseRotY, 0)
  }, [slotX, targetY, slotZ, baseRotY])

  useEffect(() => {
    const built = buildBreadGroup(item.breadId, textures)
    setBreadGroup(built)
    return () => {
      disposeBreadGroup(built)
    }
  }, [item.breadId, textures])

  // GSAP 3D drop-in animation when bread first mounts (never re-fires when customPos moves)
  useEffect(() => {
    if (!breadGroup || !animRef.current) return
    gsap.ticker.lagSmoothing(0)
    const animGroup = animRef.current
    const dropStartLocalY = Math.max(1.15, 1.65 - targetYRef.current)

    const ctx = gsap.context(() => {
      gsap.fromTo(
        animGroup.position,
        { y: dropStartLocalY },
        {
          y: 0,
          duration: 0.56,
          ease: 'bounce.out',
        },
      )
      gsap.fromTo(
        animGroup.scale,
        { x: 0.45, y: 0.45, z: 0.45 },
        {
          x: 1,
          y: 1,
          z: 1,
          duration: 0.42,
          ease: 'back.out(1.4)',
        },
      )
    })

    onTrayImpact()

    return () => {
      gsap.killTweensOf(animGroup.position)
      gsap.killTweensOf(animGroup.scale)
      ctx.revert()
    }
  }, [breadGroup, onTrayImpact])

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.()
    }
  }, [])

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }
    event.stopPropagation()
    dragCleanupRef.current?.()

    // Synchronously pause OrbitControls before its pointerdown handler fires on gl.domElement
    if (orbitControlsRef.current) {
      orbitControlsRef.current.enabled = false
    }

    didDragRef.current = false
    const startX = event.clientX
    const startY = event.clientY
    const pointerId = event.pointerId
    const breadName = getBreadById(item.breadId).name

    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const dragPlane = new THREE.Plane(
      new THREE.Vector3(0, 1, 0),
      -TRAY_SURFACE_Y,
    )
    const hitVec = new THREE.Vector3()

    let dragging = false
    let lastHitX = slotX
    let lastHitZ = slotZ
    let lastReportedOutside: boolean | null = null

    const updateDragRing = (x: number, z: number, isOutside: boolean) => {
      const ringGroup = dragRingRef.current
      if (!ringGroup) return
      ringGroup.position.set(x, TRAY_SURFACE_Y + 0.008, z)
      ringGroup.visible = true

      const ringColor = isOutside ? '#C84331' : '#D97736'
      dragOuterMatRef.current?.color.set(ringColor)
      dragInnerMatRef.current?.color.set(ringColor)
    }

    const cleanup = () => {
      window.removeEventListener('pointermove', handleWindowMove)
      window.removeEventListener('pointerup', handleWindowUp)
      window.removeEventListener('pointercancel', handleWindowCancel)
      dragCleanupRef.current = null
      isDraggingRef.current = false
      document.body.style.cursor = 'auto'
      if (dragRingRef.current) {
        dragRingRef.current.visible = false
      }
      if (orbitControlsRef.current) {
        orbitControlsRef.current.enabled = true
      }
      onBreadDragEnd(item.instanceId)
      onBreadDragStateChange(null)
    }

    const handleWindowMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return

      const dist = Math.hypot(
        moveEvent.clientX - startX,
        moveEvent.clientY - startY,
      )

      if (!dragging) {
        if (dist <= 6) return
        dragging = true
        isDraggingRef.current = true
        didDragRef.current = true
        document.body.style.cursor = 'grabbing'
        onBreadDragStart(item.instanceId)
        onSelectItem(item.instanceId)

        if (animRef.current) {
          gsap.killTweensOf(animRef.current.position)
          gsap.to(animRef.current.position, {
            y: 0.22,
            duration: 0.12,
            ease: 'power2.out',
          })
        }
      }

      const rect = gl.domElement.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return

      ndc.set(
        ((moveEvent.clientX - rect.left) / rect.width) * 2 - 1,
        -((moveEvent.clientY - rect.top) / rect.height) * 2 + 1,
      )
      raycaster.setFromCamera(ndc, camera)
      const hit = raycaster.ray.intersectPlane(dragPlane, hitVec)
      if (!hit) return

      lastHitX = hit.x
      lastHitZ = hit.z

      const isOutside = Math.abs(hit.x) > 1.85 || Math.abs(hit.z) > 1.2
      const clampedX = Math.max(-1.48, Math.min(1.48, hit.x))
      const clampedZ = Math.max(-0.86, Math.min(0.86, hit.z))

      outerGroupRef.current?.position.set(hit.x, TRAY_SURFACE_Y, hit.z)
      updateDragRing(
        isOutside ? hit.x : clampedX,
        isOutside ? hit.z : clampedZ,
        isOutside,
      )

      if (lastReportedOutside !== isOutside) {
        lastReportedOutside = isOutside
        onBreadDragStateChange({ breadName, isOutside })
      }
    }

    const handleWindowUp = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return
      const wasDragging = dragging
      cleanup()

      if (!wasDragging) return

      const isOutside = Math.abs(lastHitX) > 1.85 || Math.abs(lastHitZ) > 1.2
      if (isOutside) {
        onLiftItem(item.instanceId)
      } else {
        const clampedX = Math.max(-1.48, Math.min(1.48, lastHitX))
        const clampedZ = Math.max(-0.86, Math.min(0.86, lastHitZ))
        outerGroupRef.current?.position.set(clampedX, TRAY_SURFACE_Y, clampedZ)
        onMoveItem(item.instanceId, [clampedX, clampedZ])

        if (animRef.current) {
          gsap.killTweensOf(animRef.current.position)
          gsap.fromTo(
            animRef.current.position,
            { y: 0.22 },
            { y: 0, duration: 0.34, ease: 'bounce.out' },
          )
        }
        onTrayImpact()
      }

      window.setTimeout(() => {
        didDragRef.current = false
      }, 0)
    }

    const handleWindowCancel = (cancelEvent: PointerEvent) => {
      if (cancelEvent.pointerId !== pointerId) return
      cleanup()
      outerGroupRef.current?.position.set(slotX, targetY, slotZ)
      if (animRef.current) {
        gsap.killTweensOf(animRef.current.position)
        animRef.current.position.y = 0
      }
      window.setTimeout(() => {
        didDragRef.current = false
      }, 0)
    }

    dragCleanupRef.current = () => {
      cleanup()
      if (outerGroupRef.current) {
        outerGroupRef.current.position.set(slotX, targetY, slotZ)
      }
      if (animRef.current) {
        gsap.killTweensOf(animRef.current.position)
        animRef.current.position.y = 0
      }
    }

    window.addEventListener('pointermove', handleWindowMove)
    window.addEventListener('pointerup', handleWindowUp)
    window.addEventListener('pointercancel', handleWindowCancel)
  }

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (didDragRef.current) {
      didDragRef.current = false
      return
    }

    onSelectItem(item.instanceId)

    const animGroup = animRef.current
    if (!animGroup) return

    gsap.killTweensOf(animGroup.position)
    gsap.killTweensOf(animGroup.scale)

    gsap
      .timeline()
      .to(animGroup.scale, {
        x: 1.09,
        y: 0.9,
        z: 1.09,
        duration: 0.1,
        ease: 'power2.out',
      })
      .to(
        animGroup.position,
        {
          y: 0.18,
          duration: 0.16,
          ease: 'power2.out',
        },
        '<',
      )
      .to(animGroup.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.28,
        ease: 'back.out(1.7)',
      })
      .to(
        animGroup.position,
        {
          y: 0,
          duration: 0.42,
          ease: 'bounce.out',
        },
        '<0.02',
      )
  }

  return (
    <group>
      {isSelected && !isBeingDragged && (
        <mesh
          position={[slotX, targetY + 0.004, slotZ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.34, 0.41, 36]} />
          <meshBasicMaterial
            color="#D97736"
            transparent
            opacity={0.78}
            depthWrite={false}
          />
        </mesh>
      )}

      <group ref={dragRingRef} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.28, 0.36, 36]} />
          <meshBasicMaterial
            ref={dragOuterMatRef}
            color="#D97736"
            transparent
            opacity={0.9}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.27, 36]} />
          <meshBasicMaterial
            ref={dragInnerMatRef}
            color="#D97736"
            transparent
            opacity={0.18}
            depthWrite={false}
          />
        </mesh>
      </group>

      <group ref={outerGroupRef}>
        <group
          ref={animRef}
          onPointerDown={handlePointerDown}
          onClick={handleClick}
          onPointerOver={(event) => {
            event.stopPropagation()
            if (!isDraggingRef.current) {
              document.body.style.cursor = 'grab'
            }
          }}
          onPointerOut={() => {
            if (!isDraggingRef.current) {
              document.body.style.cursor = 'auto'
            }
          }}
        >
          {breadGroup && <primitive object={breadGroup} />}
        </group>
      </group>
    </group>
  )
}

function CameraRig({
  presetRequest,
  controlsEnabled,
  controlsRef,
}: {
  presetRequest: CameraPresetRequest
  controlsEnabled: boolean
  controlsRef: RefObject<ComponentRef<typeof OrbitControls> | null>
}) {
  'use no memo'

  const { camera } = useThree()
  const lastSeqRef = useRef(0)

  const killActiveCameraTween = useCallback(() => {
    const controls = controlsRef.current
    gsap.killTweensOf(camera.position)
    if (controls) {
      gsap.killTweensOf(controls.target)
    }
  }, [camera])

  useEffect(() => {
    if (presetRequest.seq === 0 || presetRequest.seq === lastSeqRef.current) {
      return
    }
    lastSeqRef.current = presetRequest.seq
    gsap.ticker.lagSmoothing(0)

    const controls = controlsRef.current
    const goal = CAMERA_TARGETS[presetRequest.preset]
    killActiveCameraTween()

    gsap.to(camera.position, {
      x: goal.pos[0],
      y: goal.pos[1],
      z: goal.pos[2],
      duration: 0.62,
      ease: 'power2.out',
      onUpdate: () => {
        controls?.update()
      },
    })

    if (controls) {
      gsap.to(controls.target, {
        x: goal.target[0],
        y: goal.target[1],
        z: goal.target[2],
        duration: 0.62,
        ease: 'power2.out',
        onUpdate: () => {
          controls.update()
        },
      })
    }
  }, [presetRequest, camera, killActiveCameraTween])

  useEffect(() => {
    const controls = controlsRef.current
    if (controls) {
      controls.target.set(0, 0.12, 0)
      controls.update()
    }
    return () => {
      killActiveCameraTween()
      document.body.style.cursor = 'auto'
    }
  }, [killActiveCameraTween])

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={controlsEnabled}
      enableDamping
      dampingFactor={0.07}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI / 2.25}
      minDistance={2.6}
      maxDistance={7.6}
      onStart={killActiveCameraTween}
    />
  )
}

export function BakeryTray3D({
  trayItems,
  selectedInstanceId,
  onSelectItem,
  presetRequest,
  catalogDragNdc,
  projectedDropPosRef,
  onMoveItem,
  onLiftItem,
  onBreadDragStateChange,
}: BakeryTray3DProps) {
  'use no memo'

  const trayGroupRef = useRef<THREE.Group>(null)
  const orbitControlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(
    null,
  )
  const [textures, setTextures] = useState<BakeryTextureSet | null>(null)
  const [draggingInstanceId, setDraggingInstanceId] = useState<string | null>(
    null,
  )

  useEffect(() => {
    gsap.ticker.lagSmoothing(0)
    const created = createBakeryTextureSet()
    setTextures(created)
    return () => {
      created.dispose()
    }
  }, [])

  const handleTrayImpact = useCallback(() => {
    const trayGroup = trayGroupRef.current
    if (!trayGroup) return

    gsap.killTweensOf(trayGroup.position)
    gsap
      .timeline()
      .to(trayGroup.position, {
        y: -0.024,
        duration: 0.1,
        delay: 0.15,
        ease: 'power2.out',
      })
      .to(trayGroup.position, {
        y: 0,
        duration: 0.28,
        ease: 'elastic.out(1, 0.55)',
      })
  }, [])

  const handleBreadDragStart = useCallback((instanceId: string) => {
    setDraggingInstanceId(instanceId)
  }, [])

  const handleBreadDragEnd = useCallback((instanceId: string) => {
    setDraggingInstanceId((prev) => (prev === instanceId ? null : prev))
  }, [])

  const visibleItems = trayItems.filter(
    (item) => item.slotIndex >= 0 && item.slotIndex < TRAY_SLOTS_3D.length,
  )

  const isDraggingActiveBread =
    draggingInstanceId !== null &&
    visibleItems.some((item) => item.instanceId === draggingInstanceId)

  return (
    <>
      <color attach="background" args={['#F6EFE2']} />

      {/* Offline warm bakery softbox studio lighting */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#FFF3DF"
          position={[0, 6, 1]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[8, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.35}
          color="#FFE3BA"
          position={[-5, 3, 4]}
          rotation={[0, Math.PI / 4, 0]}
          scale={[6, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#FFF7EB"
          position={[5, 3.5, -3]}
          rotation={[0, -Math.PI * 0.65, 0]}
          scale={[6, 4, 1]}
        />
      </Environment>

      <hemisphereLight args={['#FFF6E8', '#A66E3E', 0.68]} />

      <directionalLight
        position={[3.6, 5.8, 3.2]}
        intensity={1.85}
        color="#FFF3E0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
      />

      <group ref={trayGroupRef}>
        {textures && (
          <>
            <WoodenTrayMesh
              textures={textures}
              isEmpty={trayItems.length === 0}
              onClearSelection={() => onSelectItem(null)}
            />

            <CatalogDropTarget
              catalogDragNdc={catalogDragNdc}
              projectedDropPosRef={projectedDropPosRef}
            />

            {visibleItems.map((item) => (
              <BreadSlot3D
                key={item.instanceId}
                item={item}
                textures={textures}
                isSelected={item.instanceId === selectedInstanceId}
                isBeingDragged={item.instanceId === draggingInstanceId}
                onSelectItem={onSelectItem}
                onTrayImpact={handleTrayImpact}
                onMoveItem={onMoveItem}
                onLiftItem={onLiftItem}
                onBreadDragStart={handleBreadDragStart}
                onBreadDragEnd={handleBreadDragEnd}
                onBreadDragStateChange={onBreadDragStateChange}
                orbitControlsRef={orbitControlsRef}
              />
            ))}
          </>
        )}
      </group>

      <ContactShadows
        position={[0, -0.02, 0]}
        opacity={0.35}
        blur={2.2}
        scale={8}
        far={3.5}
        color="#4A2A14"
      />

      <CameraRig
        presetRequest={presetRequest}
        controlsEnabled={!isDraggingActiveBread}
        controlsRef={orbitControlsRef}
      />
    </>
  )
}
