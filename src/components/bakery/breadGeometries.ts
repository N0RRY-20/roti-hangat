import * as THREE from 'three'
import type { BakeryTextureSet } from './bakeryTextures'
import type { BreadId } from './breadCatalog'

function finalizeBreadGroup(group: THREE.Group): THREE.Group {
  group.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(group)
  const minY = box.min.y
  const centerX = (box.min.x + box.max.x) * 0.5
  const centerZ = (box.min.z + box.max.z) * 0.5

  for (const child of group.children) {
    child.position.x -= centerX
    child.position.y -= minY
    child.position.z -= centerZ
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true
      obj.receiveShadow = true
    }
  })

  group.updateMatrixWorld(true)
  return group
}

export function disposeBreadGroup(group: THREE.Group): void {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      geometries.add(obj.geometry)
      if (Array.isArray(obj.material)) {
        for (const mat of obj.material) {
          materials.add(mat)
        }
      } else {
        materials.add(obj.material)
      }
    }
  })

  for (const geometry of geometries) {
    geometry.dispose()
  }
  for (const material of materials) {
    material.dispose()
  }
}

function createBreadSliceShape(halfW: number, bodyH: number): THREE.Shape {
  const topHalfW = halfW * 1.04
  const shape = new THREE.Shape()
  shape.moveTo(-halfW, 0)
  shape.lineTo(halfW, 0)
  shape.lineTo(topHalfW, bodyH)
  shape.absarc(0, bodyH, topHalfW, 0, Math.PI, false)
  shape.lineTo(-halfW, 0)
  return shape
}

function buildMilkLoaf(textures: BakeryTextureSet): THREE.Group {
  const group = new THREE.Group()

  const crustMat = new THREE.MeshStandardMaterial({
    map: textures.milkCrust,
    color: '#C87A32',
    roughness: 0.56,
    metalness: 0.02,
  })

  const sideCrustMat = new THREE.MeshStandardMaterial({
    map: textures.milkCrust,
    color: '#F3CA92',
    roughness: 0.72,
    metalness: 0.01,
  })

  const crumbMat = new THREE.MeshStandardMaterial({
    map: textures.crumbSlice,
    color: '#FFFDF7',
    roughness: 0.88,
    metalness: 0,
  })

  // Extruded soft loaf body
  const sliceShape = createBreadSliceShape(0.17, 0.205)
  const bodyGeo = new THREE.ExtrudeGeometry(sliceShape, {
    depth: 0.68,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.014,
    bevelSegments: 4,
    curveSegments: 20,
  })
  bodyGeo.translate(0, 0, -0.34)
  const bodyMesh = new THREE.Mesh(bodyGeo, sideCrustMat)
  group.add(bodyMesh)

  // 4 plumper, higher rich golden-brown Pullman loaf domes along Z (tucked cleanly behind slice)
  const lobeGeo = new THREE.SphereGeometry(0.178, 26, 20)
  const lobePositions = [-0.25, -0.09, 0.07, 0.225]
  for (const zPos of lobePositions) {
    const lobe = new THREE.Mesh(lobeGeo, crustMat)
    lobe.position.set(0, 0.245, zPos)
    lobe.scale.set(1.03, 1.08, 0.65)
    group.add(lobe)
  }

  // Front pale creamy porous crumb slice cap (+Z face)
  const sliceCapGeo = new THREE.ShapeGeometry(
    createBreadSliceShape(0.163, 0.2),
    20,
  )
  const posAttr = sliceCapGeo.attributes.position
  const uvArr = new Float32Array(posAttr.count * 2)
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i)
    const py = posAttr.getY(i)
    uvArr[i * 2] = (px + 0.17) / 0.34
    uvArr[i * 2 + 1] = py / 0.38
  }
  sliceCapGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2))

  const sliceCap = new THREE.Mesh(sliceCapGeo, crumbMat)
  sliceCap.position.set(0, 0.004, 0.368)
  group.add(sliceCap)

  return finalizeBreadGroup(group)
}

function createRoundedBoxShape(
  halfW: number,
  halfD: number,
  radius: number,
): THREE.Shape {
  const shape = new THREE.Shape()
  shape.moveTo(-halfW + radius, -halfD)
  shape.lineTo(halfW - radius, -halfD)
  shape.quadraticCurveTo(halfW, -halfD, halfW, -halfD + radius)
  shape.lineTo(halfW, halfD - radius)
  shape.quadraticCurveTo(halfW, halfD, halfW - radius, halfD)
  shape.lineTo(-halfW + radius, halfD)
  shape.quadraticCurveTo(-halfW, halfD, -halfW, halfD - radius)
  shape.lineTo(-halfW, -halfD + radius)
  shape.quadraticCurveTo(-halfW, -halfD, -halfW + radius, -halfD)
  return shape
}

function buildChocolatePullApart(textures: BakeryTextureSet): THREE.Group {
  const group = new THREE.Group()

  const baseSkirtMat = new THREE.MeshStandardMaterial({
    map: textures.briocheGlaze,
    color: '#EBC082',
    roughness: 0.66,
    metalness: 0.01,
  })

  const briocheMat = new THREE.MeshStandardMaterial({
    map: textures.briocheGlaze,
    color: '#F2BC78',
    roughness: 0.28,
    metalness: 0.03,
  })

  const chipMat = new THREE.MeshStandardMaterial({
    color: '#241008',
    roughness: 0.25,
    metalness: 0.06,
  })

  // Soft rounded-box golden bread base skirt (~0.16 tall)
  const skirtShape = createRoundedBoxShape(0.295, 0.195, 0.055)
  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.135,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.014,
    bevelSegments: 3,
    curveSegments: 10,
  })
  skirtGeo.rotateX(Math.PI * 0.5)
  const skirtMesh = new THREE.Mesh(skirtGeo, baseSkirtMat)
  skirtMesh.position.set(0, 0.15, 0)
  group.add(skirtMesh)

  // 3x2 cluster of glazed round-top brioche domes seated into the skirt
  const bunGeo = new THREE.SphereGeometry(0.128, 22, 16)
  const colPositions = [-0.2, 0, 0.2]
  const rowPositions = [-0.105, 0.105]

  const chipGeo = new THREE.SphereGeometry(0.023, 12, 10)
  const chipOffsets: readonly [number, number, number][] = [
    [-0.038, 0.105, 0.024],
    [0.044, 0.102, -0.032],
    [0.0, 0.095, 0.064],
  ]

  for (let colIdx = 0; colIdx < colPositions.length; colIdx++) {
    for (let rowIdx = 0; rowIdx < rowPositions.length; rowIdx++) {
      const bx = colPositions[colIdx]
      const bz = rowPositions[rowIdx]

      const bun = new THREE.Mesh(bunGeo, briocheMat)
      bun.position.set(bx, 0.145, bz)
      bun.scale.set(0.95, 0.88, 0.95)
      group.add(bun)

      // Larger recessed dark chocolate chips (~0.046 width) readable from 3/4 and Atas
      for (let c = 0; c < chipOffsets.length; c++) {
        if (colIdx === 1 && rowIdx === 1 && c === 2) continue
        const [ox, oy, oz] = chipOffsets[c]
        const sign = (colIdx + rowIdx + c) % 2 === 0 ? 1 : -1
        const chip = new THREE.Mesh(chipGeo, chipMat)
        chip.position.set(bx + ox * sign, 0.145 + oy, bz + oz * sign)
        chip.scale.set(1.05, 0.82, 1.05)
        group.add(chip)
      }
    }
  }

  // Seam chocolate chips nestled visibly between buns
  const seamChips: readonly [number, number, number][] = [
    [-0.1, 0.218, 0.0],
    [0.1, 0.222, 0.015],
  ]
  for (const [sx, sy, sz] of seamChips) {
    const seamChip = new THREE.Mesh(chipGeo, chipMat)
    seamChip.position.set(sx, sy, sz)
    seamChip.scale.set(1.05, 0.82, 1.05)
    group.add(seamChip)
  }

  return finalizeBreadGroup(group)
}

function buildCroissant(textures: BakeryTextureSet): THREE.Group {
  const group = new THREE.Group()

  const pastryMat = new THREE.MeshStandardMaterial({
    map: textures.croissantFlaky,
    color: '#F2BC78',
    roughness: 0.45,
    metalness: 0.03,
  })

  const tipMat = new THREE.MeshStandardMaterial({
    map: textures.croissantFlaky,
    color: '#C77A34',
    roughness: 0.54,
    metalness: 0.02,
  })

  // Continuous inner spine connecting all overlapping folds so horns never detach
  const spinePoints: THREE.Vector3[] = []
  const totalSegments = 13
  const arcRadius = 0.215
  for (let i = 0; i < totalSegments; i++) {
    const t = (i / (totalSegments - 1)) * 2 - 1
    const angle = t * 1.16
    const x = Math.sin(angle) * arcRadius * 1.18
    const z = (1 - Math.cos(angle)) * arcRadius * 1.05 - 0.08
    const taper = 1 - Math.pow(Math.abs(t), 1.8) * 0.62
    const y = 0.105 * taper + (1 - Math.abs(t)) * 0.022
    spinePoints.push(new THREE.Vector3(x, y, z))
  }

  const spineCurve = new THREE.CatmullRomCurve3(spinePoints)
  const spineGeo = new THREE.TubeGeometry(spineCurve, 44, 0.034, 12, false)
  const spineMesh = new THREE.Mesh(spineGeo, tipMat)
  spineMesh.scale.set(1, 0.85, 1)
  group.add(spineMesh)

  // 13 tightly overlapping tapered laminated pastry segments (>=50% overlap throughout)
  const segmentGeo = new THREE.SphereGeometry(0.118, 22, 16)
  for (let i = 0; i < totalSegments; i++) {
    const t = (i / (totalSegments - 1)) * 2 - 1
    const angle = t * 1.16
    const x = Math.sin(angle) * arcRadius * 1.18
    const z = (1 - Math.cos(angle)) * arcRadius * 1.05 - 0.08
    const taper = 1 - Math.pow(Math.abs(t), 1.8) * 0.62
    const y = 0.105 * taper + (1 - Math.abs(t)) * 0.022

    const isTip = i <= 1 || i >= totalSegments - 2
    const seg = new THREE.Mesh(segmentGeo, isTip ? tipMat : pastryMat)
    seg.position.set(x, y, z)
    seg.rotation.y = -angle * 0.92
    seg.scale.set(taper * 0.92, taper * 0.84, taper * 1.04)
    group.add(seg)
  }

  return finalizeBreadGroup(group)
}

function buildCinnamonRoll(textures: BakeryTextureSet): THREE.Group {
  const group = new THREE.Group()

  const doughMat = new THREE.MeshStandardMaterial({
    map: textures.cinnamonSwirl,
    color: '#F2C382',
    roughness: 0.62,
    metalness: 0.02,
  })

  const cinnamonMat = new THREE.MeshStandardMaterial({
    color: '#56230D',
    roughness: 0.78,
    metalness: 0.01,
  })

  const icingMat = new THREE.MeshStandardMaterial({
    color: '#FFFAF0',
    roughness: 0.16,
    metalness: 0.02,
  })

  // Plump outer baked base rim
  const baseGeo = new THREE.CylinderGeometry(0.265, 0.252, 0.16, 32)
  const baseMesh = new THREE.Mesh(baseGeo, doughMat)
  baseMesh.position.set(0, 0.08, 0)
  group.add(baseMesh)

  // Spiraled pastry coil on top (unscaled in Y so icing sits cleanly proud on top)
  const doughPoints: THREE.Vector3[] = []
  const cinnamonPoints: THREE.Vector3[] = []
  const turns = 2.65
  const steps = 68
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const theta = u * Math.PI * 2 * turns
    const r = 0.018 + u * 0.215
    const yTop = 0.17 + (1 - u) * 0.024
    doughPoints.push(
      new THREE.Vector3(Math.cos(theta) * r, yTop, Math.sin(theta) * r),
    )

    const rCin = Math.max(0.014, r - 0.024)
    cinnamonPoints.push(
      new THREE.Vector3(
        Math.cos(theta + 0.16) * rCin,
        yTop + 0.018,
        Math.sin(theta + 0.16) * rCin,
      ),
    )
  }

  const doughCurve = new THREE.CatmullRomCurve3(doughPoints)
  const doughTubeGeo = new THREE.TubeGeometry(doughCurve, 72, 0.042, 12, false)
  const doughTube = new THREE.Mesh(doughTubeGeo, doughMat)
  group.add(doughTube)

  const cinnamonCurve = new THREE.CatmullRomCurve3(cinnamonPoints)
  const cinnamonTubeGeo = new THREE.TubeGeometry(
    cinnamonCurve,
    68,
    0.018,
    8,
    false,
  )
  const cinnamonTube = new THREE.Mesh(cinnamonTubeGeo, cinnamonMat)
  group.add(cinnamonTube)

  // Glossy cream-white icing spiral clearly ON TOP of the coil + 2 side glaze drips
  const icingPoints: THREE.Vector3[] = []
  for (let i = 0; i <= 54; i++) {
    const u = i / 54
    const theta = u * Math.PI * 2 * 2.18 + 0.35
    const r = 0.028 + u * 0.222
    const wave = Math.sin(u * 15) * 0.008
    const yIcing = 0.224 + (1 - u) * 0.024 + wave
    icingPoints.push(
      new THREE.Vector3(Math.cos(theta) * r, yIcing, Math.sin(theta) * r),
    )
  }
  const endTheta = 2.18 * Math.PI * 2 + 0.35
  // Drip 1 cascading down outer rim
  icingPoints.push(
    new THREE.Vector3(
      Math.cos(endTheta) * 0.264,
      0.165,
      Math.sin(endTheta) * 0.264,
    ),
  )
  icingPoints.push(
    new THREE.Vector3(
      Math.cos(endTheta) * 0.268,
      0.068,
      Math.sin(endTheta) * 0.268,
    ),
  )

  const icingCurve = new THREE.CatmullRomCurve3(icingPoints)
  const icingGeo = new THREE.TubeGeometry(icingCurve, 80, 0.027, 12, false)
  const icingMesh = new THREE.Mesh(icingGeo, icingMat)
  group.add(icingMesh)

  // Second distinct side glaze drip on opposite flank
  const drip2Angle = Math.PI * 1.15
  const drip2Curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(
      Math.cos(drip2Angle) * 0.19,
      0.226,
      Math.sin(drip2Angle) * 0.19,
    ),
    new THREE.Vector3(
      Math.cos(drip2Angle) * 0.258,
      0.195,
      Math.sin(drip2Angle) * 0.258,
    ),
    new THREE.Vector3(
      Math.cos(drip2Angle) * 0.268,
      0.135,
      Math.sin(drip2Angle) * 0.268,
    ),
    new THREE.Vector3(
      Math.cos(drip2Angle) * 0.265,
      0.062,
      Math.sin(drip2Angle) * 0.265,
    ),
  ])
  const drip2Geo = new THREE.TubeGeometry(drip2Curve, 24, 0.022, 10, false)
  const drip2Mesh = new THREE.Mesh(drip2Geo, icingMat)
  group.add(drip2Mesh)

  return finalizeBreadGroup(group)
}

function createAlmondSlashShape(
  halfLen: number,
  halfWidth: number,
): THREE.Shape {
  const shape = new THREE.Shape()
  shape.moveTo(-halfLen, 0)
  shape.quadraticCurveTo(0, halfWidth, halfLen, 0)
  shape.quadraticCurveTo(0, -halfWidth, -halfLen, 0)
  return shape
}

function buildBaguette(textures: BakeryTextureSet): THREE.Group {
  const group = new THREE.Group()
  // Diagonal inner holder so slender baguette fits cleanly inside 4x2 grid slots
  const holder = new THREE.Group()
  holder.rotation.y = 0.96
  group.add(holder)

  const crustMat = new THREE.MeshStandardMaterial({
    map: textures.baguetteFlour,
    color: '#EEC088',
    roughness: 0.84,
    metalness: 0.01,
  })

  const scoreBorderMat = new THREE.MeshStandardMaterial({
    color: '#A8581C',
    roughness: 0.68,
    metalness: 0.02,
  })

  const scoreInnerMat = new THREE.MeshStandardMaterial({
    color: '#F3D5A3',
    roughness: 0.88,
    metalness: 0,
  })

  // Slender tapered French demi-baguette body (length ~0.86)
  const profile: THREE.Vector2[] = []
  const halfLen = 0.43
  const maxR = 0.094
  const segs = 28
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const y = (u - 0.5) * (halfLen * 2)
    const norm = Math.abs(u - 0.5) * 2
    const radius = Math.max(
      0.008,
      maxR * Math.pow(1 - Math.pow(norm, 2.2), 0.58),
    )
    profile.push(new THREE.Vector2(radius, y))
  }
  const bodyGeo = new THREE.LatheGeometry(profile, 26)
  bodyGeo.rotateZ(Math.PI * 0.5)

  const bodyMesh = new THREE.Mesh(bodyGeo, crustMat)
  bodyMesh.scale.set(1, 0.78, 1.04)
  bodyMesh.position.set(0, 0.074, 0)
  holder.add(bodyMesh)

  // 5 flush sculpted diamond/almond scored ear slits curving cleanly over the baguette top
  const slashXPositions = [-0.25, -0.125, 0.0, 0.125, 0.25]
  for (const sx of slashXPositions) {
    const norm = Math.abs(sx) / halfLen
    const rAtX = maxR * Math.pow(1 - Math.pow(norm, 2.2), 0.58)
    const topY = 0.074 + rAtX * 0.78
    const dNorm = 0.02
    const nextR =
      maxR * Math.pow(1 - Math.pow(Math.min(0.99, norm + dNorm), 2.2), 0.58)
    const slopeAngle = Math.atan2((nextR - rAtX) * 0.78, dNorm * halfLen)
    const tiltZ = sx >= 0 ? slopeAngle : -slopeAngle

    const outerGeo = new THREE.ShapeGeometry(
      createAlmondSlashShape(0.068, 0.024),
      12,
    )
    outerGeo.rotateX(-Math.PI * 0.5)
    outerGeo.rotateY(0.46)
    const oPos = outerGeo.attributes.position
    for (let i = 0; i < oPos.count; i++) {
      const vz = oPos.getZ(i)
      oPos.setY(i, oPos.getY(i) - vz * vz * 3.8)
    }
    outerGeo.computeVertexNormals()

    const innerGeo = new THREE.ShapeGeometry(
      createAlmondSlashShape(0.052, 0.015),
      12,
    )
    innerGeo.rotateX(-Math.PI * 0.5)
    innerGeo.rotateY(0.46)
    const iPos = innerGeo.attributes.position
    for (let i = 0; i < iPos.count; i++) {
      const vz = iPos.getZ(i)
      iPos.setY(i, iPos.getY(i) - vz * vz * 3.8)
    }
    innerGeo.computeVertexNormals()

    const outerSlash = new THREE.Mesh(outerGeo, scoreBorderMat)
    outerSlash.position.set(sx, topY + 0.001, 0)
    outerSlash.rotation.z = tiltZ
    holder.add(outerSlash)

    const innerSlash = new THREE.Mesh(innerGeo, scoreInnerMat)
    innerSlash.position.set(sx, topY + 0.0025, 0)
    innerSlash.rotation.z = tiltZ
    holder.add(innerSlash)
  }

  return finalizeBreadGroup(group)
}

function buildSourdoughBoule(textures: BakeryTextureSet): THREE.Group {
  const group = new THREE.Group()

  const crustMat = new THREE.MeshStandardMaterial({
    map: textures.sourdoughCrust,
    color: '#E8B882',
    roughness: 0.88,
    metalness: 0.01,
  })

  const earEdgeMat = new THREE.MeshStandardMaterial({
    color: '#6E2E10',
    roughness: 0.72,
    metalness: 0.02,
  })

  const earCrumbMat = new THREE.MeshStandardMaterial({
    color: '#ECCF9E',
    roughness: 0.9,
    metalness: 0,
  })

  // Slightly flattened organic artisan boule with planar top UV mapping for wheat-leaf stencil
  const bouleGeo = new THREE.SphereGeometry(0.3, 36, 26)
  const pos = bouleGeo.attributes.position
  const uv = bouleGeo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i)
    let vy = pos.getY(i)
    const vz = pos.getZ(i)
    if (vy < -0.13) {
      vy = -0.13 + (vy + 0.13) * 0.15
    }
    const ripple =
      1 + 0.025 * Math.sin(vx * 9 + vz * 7) + 0.02 * Math.cos(vz * 11)
    const nx = vx * ripple
    const ny = vy * 0.72
    const nz = vz * ripple * 0.96
    pos.setXYZ(i, nx, ny, nz)

    const uPlanar = Math.min(0.98, Math.max(0.02, 0.5 + nx / 0.62))
    const vPlanar = Math.min(0.98, Math.max(0.02, 0.5 - nz / 0.62))
    uv.setXY(i, uPlanar, vPlanar)
  }
  uv.needsUpdate = true
  bouleGeo.computeVertexNormals()

  const bouleMesh = new THREE.Mesh(bouleGeo, crustMat)
  bouleMesh.position.set(0, 0.11, 0)
  group.add(bouleMesh)

  // Crisp diagonal split crust ear ridge + pale interior score crease
  const earCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.25, -0.18),
    new THREE.Vector3(0.08, 0.302, -0.05),
    new THREE.Vector3(0.14, 0.296, 0.09),
    new THREE.Vector3(0.06, 0.23, 0.21),
  ])
  const earGeo = new THREE.TubeGeometry(earCurve, 32, 0.022, 10, false)
  const earMesh = new THREE.Mesh(earGeo, earEdgeMat)
  earMesh.scale.set(1.15, 0.75, 1)
  group.add(earMesh)

  const creaseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.06, 0.244, -0.17),
    new THREE.Vector3(0.105, 0.295, -0.045),
    new THREE.Vector3(0.165, 0.289, 0.09),
    new THREE.Vector3(0.08, 0.224, 0.2),
  ])
  const creaseGeo = new THREE.TubeGeometry(creaseCurve, 32, 0.015, 8, false)
  const creaseMesh = new THREE.Mesh(creaseGeo, earCrumbMat)
  group.add(creaseMesh)

  return finalizeBreadGroup(group)
}

function buildSugarDonut(textures: BakeryTextureSet): THREE.Group {
  const group = new THREE.Group()

  const doughMat = new THREE.MeshStandardMaterial({
    color: '#D68838',
    roughness: 0.64,
    metalness: 0.02,
  })

  const beltMat = new THREE.MeshStandardMaterial({
    color: '#F2CB8D',
    roughness: 0.78,
    metalness: 0.01,
  })

  const sugarMat = new THREE.MeshStandardMaterial({
    map: textures.donutSugar,
    color: '#FFFFFF',
    roughness: 0.94,
    metalness: 0,
  })

  // Main plump toroidal fried donut ring with open hollow center hole
  const bodyGeo = new THREE.TorusGeometry(0.195, 0.095, 24, 48)
  bodyGeo.rotateX(Math.PI * 0.5)
  const bodyMesh = new THREE.Mesh(bodyGeo, doughMat)
  bodyMesh.scale.set(1, 0.86, 1)
  bodyMesh.position.set(0, 0.086, 0)
  group.add(bodyMesh)

  // Lighter golden center fry belt ("white ring")
  const beltGeo = new THREE.TorusGeometry(0.195, 0.097, 12, 48)
  beltGeo.rotateX(Math.PI * 0.5)
  const beltMesh = new THREE.Mesh(beltGeo, beltMat)
  beltMesh.scale.set(1.01, 0.25, 1.01)
  beltMesh.position.set(0, 0.084, 0)
  group.add(beltMesh)

  // Sculpted snowy white powdered sugar upper cap cleanly proud above top half of ring
  const capPoints: THREE.Vector2[] = []
  const capSteps = 20
  const ringR = 0.195
  const tubeR = 0.101
  for (let i = 0; i <= capSteps; i++) {
    const u = i / capSteps
    const theta = 0.24 + u * (Math.PI - 0.48)
    const radial = ringR + Math.cos(theta) * tubeR
    const height = 0.088 + Math.sin(theta) * tubeR * 0.88
    capPoints.push(new THREE.Vector2(radial, height))
  }
  const sugarCapGeo = new THREE.LatheGeometry(capPoints, 48)
  const sugarCap = new THREE.Mesh(sugarCapGeo, sugarMat)
  group.add(sugarCap)

  return finalizeBreadGroup(group)
}

export function buildBreadGroup(
  breadId: BreadId,
  textures: BakeryTextureSet,
): THREE.Group {
  switch (breadId) {
    case 'roti-tawar-susu':
      return buildMilkLoaf(textures)
    case 'roti-sobek-cokelat':
      return buildChocolatePullApart(textures)
    case 'croissant-mentega':
      return buildCroissant(textures)
    case 'cinnamon-roll':
      return buildCinnamonRoll(textures)
    case 'baguette':
      return buildBaguette(textures)
    case 'sourdough-bulat':
      return buildSourdoughBoule(textures)
    case 'donat-gula':
      return buildSugarDonut(textures)
  }
}
