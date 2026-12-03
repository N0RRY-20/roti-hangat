import * as THREE from 'three'

export interface BakeryTextureSet {
  woodAlbedo: THREE.CanvasTexture
  woodRoughness: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  emptyTrayText: THREE.CanvasTexture
  milkCrust: THREE.CanvasTexture
  crumbSlice: THREE.CanvasTexture
  briocheGlaze: THREE.CanvasTexture
  croissantFlaky: THREE.CanvasTexture
  cinnamonSwirl: THREE.CanvasTexture
  baguetteFlour: THREE.CanvasTexture
  sourdoughCrust: THREE.CanvasTexture
  donutSugar: THREE.CanvasTexture
  dispose: () => void
}

function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function makeCanvas(
  width: number,
  height: number,
): {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
} {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable')
  }
  return { canvas, ctx }
}

function toTexture(
  canvas: HTMLCanvasElement,
  options: {
    srgb: boolean
    repeatX?: number
    repeatY?: number
    clamp?: boolean
  },
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.anisotropy = 4
  if (options.clamp) {
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
  } else {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1)
  }
  tex.needsUpdate = true
  return tex
}

function buildWoodTextures(): {
  woodAlbedo: THREE.CanvasTexture
  woodRoughness: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
} {
  const w = 1024
  const h = 512
  const rng = createRng(4821)

  const albedo = makeCanvas(w, h)
  const rough = makeCanvas(w, h)
  const bump = makeCanvas(w, h)

  // Base oak tone
  const baseGrad = albedo.ctx.createLinearGradient(0, 0, 0, h)
  baseGrad.addColorStop(0, '#C78A4B')
  baseGrad.addColorStop(0.5, '#CE9353')
  baseGrad.addColorStop(1, '#BE7F40')
  albedo.ctx.fillStyle = baseGrad
  albedo.ctx.fillRect(0, 0, w, h)

  rough.ctx.fillStyle = '#ADADAD'
  rough.ctx.fillRect(0, 0, w, h)

  bump.ctx.fillStyle = '#808080'
  bump.ctx.fillRect(0, 0, w, h)

  // Horizontal oak grain bands & wavy cathedral rings
  const knots = [
    { x: 260, y: 155, rx: 85, ry: 22 },
    { x: 745, y: 350, rx: 95, ry: 24 },
  ]

  for (let row = 0; row < 260; row++) {
    const baseY = (row / 260) * h
    const shade = rng()
    const thickness = 0.8 + rng() * 2.1
    const alpha = 0.08 + rng() * 0.16

    albedo.ctx.beginPath()
    rough.ctx.beginPath()
    bump.ctx.beginPath()

    for (let x = 0; x <= w; x += 16) {
      let deflection =
        Math.sin(x * 0.008 + row * 0.25) * 4.5 +
        Math.cos(x * 0.019 - row * 0.14) * 2.2

      for (const knot of knots) {
        const dx = (x - knot.x) / knot.rx
        const dy = (baseY - knot.y) / knot.ry
        const dist2 = dx * dx + dy * dy
        if (dist2 < 4.5) {
          const push = Math.exp(-dist2 * 0.9) * 14
          deflection += baseY >= knot.y ? push : -push
        }
      }

      const py = baseY + deflection
      if (x === 0) {
        albedo.ctx.moveTo(x, py)
        rough.ctx.moveTo(x, py)
        bump.ctx.moveTo(x, py)
      } else {
        albedo.ctx.lineTo(x, py)
        rough.ctx.lineTo(x, py)
        bump.ctx.lineTo(x, py)
      }
    }

    albedo.ctx.lineWidth = thickness
    albedo.ctx.strokeStyle =
      shade > 0.55
        ? `rgba(128, 72, 28, ${alpha})`
        : `rgba(227, 173, 110, ${alpha * 0.85})`
    albedo.ctx.stroke()

    rough.ctx.lineWidth = thickness
    rough.ctx.strokeStyle =
      shade > 0.55
        ? `rgba(185, 185, 185, ${alpha})`
        : `rgba(125, 125, 125, ${alpha})`
    rough.ctx.stroke()

    bump.ctx.lineWidth = thickness
    bump.ctx.strokeStyle =
      shade > 0.55
        ? `rgba(92, 92, 92, ${alpha * 1.4})`
        : `rgba(175, 175, 175, ${alpha * 1.1})`
    bump.ctx.stroke()
  }

  // Oak pores / medullary flecks
  for (let i = 0; i < 1600; i++) {
    const px = rng() * w
    const py = rng() * h
    const len = 8 + rng() * 26
    const dark = rng() > 0.35
    albedo.ctx.fillStyle = dark
      ? 'rgba(116, 65, 25, 0.14)'
      : 'rgba(232, 182, 120, 0.12)'
    albedo.ctx.fillRect(px, py, len, 1.3)

    bump.ctx.fillStyle = dark
      ? 'rgba(70, 70, 70, 0.22)'
      : 'rgba(170, 170, 170, 0.16)'
    bump.ctx.fillRect(px, py, len, 1.3)
  }

  // Subtle wood knots
  for (const knot of knots) {
    for (let ring = 4; ring >= 1; ring--) {
      albedo.ctx.beginPath()
      albedo.ctx.ellipse(
        knot.x,
        knot.y,
        (knot.rx * ring) / 7,
        (knot.ry * ring) / 6,
        0.04,
        0,
        Math.PI * 2,
      )
      albedo.ctx.strokeStyle = `rgba(104, 56, 20, ${0.14 + (5 - ring) * 0.05})`
      albedo.ctx.lineWidth = 2.2
      albedo.ctx.stroke()
    }
  }

  return {
    woodAlbedo: toTexture(albedo.canvas, { srgb: true }),
    woodRoughness: toTexture(rough.canvas, { srgb: false }),
    woodBump: toTexture(bump.canvas, { srgb: false }),
  }
}

function buildEmptyTrayTextTexture(): THREE.CanvasTexture {
  const w = 1024
  const h = 512
  const { canvas, ctx } = makeCanvas(w, h)

  ctx.clearRect(0, 0, w, h)

  // Subtle carved hairline frame
  ctx.strokeStyle = 'rgba(75, 43, 22, 0.16)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(220, 290)
  ctx.lineTo(w - 220, 290)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Light inner-bevel highlight beneath carved ink
  ctx.fillStyle = 'rgba(244, 210, 164, 0.45)'
  ctx.font = '700 54px Georgia, serif'
  ctx.fillText('Nampanmu masih kosong', w / 2, 220 + 2)

  ctx.fillStyle = 'rgba(67, 37, 18, 0.84)'
  ctx.fillText('Nampanmu masih kosong', w / 2, 220)

  ctx.fillStyle = 'rgba(244, 210, 164, 0.4)'
  ctx.font = '600 29px sans-serif'
  ctx.fillText('Tekan + atau seret roti ke sini', w / 2, 344 + 1.5)

  ctx.fillStyle = 'rgba(84, 48, 25, 0.78)'
  ctx.fillText('Tekan + atau seret roti ke sini', w / 2, 344)

  return toTexture(canvas, { srgb: true, clamp: true })
}

function buildMilkCrustTexture(): THREE.CanvasTexture {
  const size = 512
  const rng = createRng(1103)
  const { canvas, ctx } = makeCanvas(size, size)

  const grad = ctx.createLinearGradient(0, 0, 0, size)
  grad.addColorStop(0, '#9E4D16')
  grad.addColorStop(0.35, '#C87A32')
  grad.addColorStop(0.75, '#D98E44')
  grad.addColorStop(1, '#BA6C28')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  for (let i = 0; i < 2400; i++) {
    const x = rng() * size
    const y = rng() * size
    const r = 1.5 + rng() * 5
    const warm = rng() > 0.45
    ctx.fillStyle = warm
      ? `rgba(128, 56, 16, ${0.06 + rng() * 0.1})`
      : `rgba(242, 194, 128, ${0.05 + rng() * 0.08})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  return toTexture(canvas, { srgb: true })
}

function buildCrumbSliceTexture(): THREE.CanvasTexture {
  const size = 512
  const rng = createRng(2207)
  const { canvas, ctx } = makeCanvas(size, size)

  // Toasted border
  ctx.fillStyle = '#C9752B'
  ctx.fillRect(0, 0, size, size)

  // Soft ivory milk bread interior
  const inner = ctx.createRadialGradient(
    size * 0.5,
    size * 0.52,
    size * 0.08,
    size * 0.5,
    size * 0.5,
    size * 0.52,
  )
  inner.addColorStop(0, '#FCF2DF')
  inner.addColorStop(0.78, '#F6E5C5')
  inner.addColorStop(0.94, '#E8C591')
  inner.addColorStop(1, '#CC7E36')
  ctx.fillStyle = inner
  ctx.fillRect(16, 16, size - 32, size - 32)

  // Organic airy crumb pores
  for (let i = 0; i < 3200; i++) {
    const x = 22 + rng() * (size - 44)
    const y = 22 + rng() * (size - 44)
    const rx = 1 + rng() * 3.4
    const ry = 0.8 + rng() * 2.4
    ctx.fillStyle =
      rng() > 0.25
        ? `rgba(208, 172, 122, ${0.14 + rng() * 0.22})`
        : `rgba(255, 250, 240, ${0.22 + rng() * 0.2})`
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }

  return toTexture(canvas, { srgb: true, clamp: true })
}

function buildBriocheGlazeTexture(): THREE.CanvasTexture {
  const size = 512
  const rng = createRng(3313)
  const { canvas, ctx } = makeCanvas(size, size)

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.35,
    size * 0.05,
    size * 0.5,
    size * 0.5,
    size * 0.65,
  )
  grad.addColorStop(0, '#D47626')
  grad.addColorStop(0.55, '#DF9142')
  grad.addColorStop(1, '#F1BD78')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  for (let i = 0; i < 1800; i++) {
    const x = rng() * size
    const y = rng() * size
    const r = 2 + rng() * 6
    ctx.fillStyle =
      rng() > 0.5
        ? `rgba(155, 72, 18, ${0.04 + rng() * 0.07})`
        : `rgba(252, 217, 160, ${0.05 + rng() * 0.07})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  return toTexture(canvas, { srgb: true })
}

function buildCroissantFlakyTexture(): THREE.CanvasTexture {
  const size = 512
  const rng = createRng(4409)
  const { canvas, ctx } = makeCanvas(size, size)

  ctx.fillStyle = '#D58434'
  ctx.fillRect(0, 0, size, size)

  // Laminated flaky bands
  for (let y = 0; y < size; y += 6) {
    const isLight = (y / 6) % 2 === 0
    ctx.fillStyle = isLight
      ? `rgba(244, 194, 122, ${0.14 + rng() * 0.14})`
      : `rgba(148, 70, 20, ${0.16 + rng() * 0.14})`
    ctx.fillRect(0, y, size, 3 + rng() * 2)
  }

  // Crisp golden blister flakes
  for (let i = 0; i < 2000; i++) {
    const x = rng() * size
    const y = rng() * size
    ctx.fillStyle =
      rng() > 0.45 ? 'rgba(252, 224, 174, 0.18)' : 'rgba(122, 54, 14, 0.18)'
    ctx.fillRect(x, y, 3 + rng() * 8, 1.5 + rng() * 3)
  }

  return toTexture(canvas, { srgb: true })
}

function buildCinnamonSwirlTexture(): THREE.CanvasTexture {
  const size = 512
  const rng = createRng(5501)
  const { canvas, ctx } = makeCanvas(size, size)

  ctx.fillStyle = '#DF9E56'
  ctx.fillRect(0, 0, size, size)

  // Warm cinnamon sugar bands
  for (let i = 0; i < 38; i++) {
    const y = rng() * size
    const h = 4 + rng() * 14
    ctx.fillStyle = `rgba(98, 41, 14, ${0.24 + rng() * 0.35})`
    ctx.fillRect(0, y, size, h)
  }

  for (let i = 0; i < 2200; i++) {
    const x = rng() * size
    const y = rng() * size
    ctx.fillStyle =
      rng() > 0.4
        ? `rgba(82, 33, 10, ${0.18 + rng() * 0.25})`
        : `rgba(248, 212, 162, ${0.12 + rng() * 0.15})`
    ctx.beginPath()
    ctx.arc(x, y, 1 + rng() * 2.5, 0, Math.PI * 2)
    ctx.fill()
  }

  return toTexture(canvas, { srgb: true })
}

function buildBaguetteFlourTexture(): THREE.CanvasTexture {
  const size = 512
  const rng = createRng(6607)
  const { canvas, ctx } = makeCanvas(size, size)

  const grad = ctx.createLinearGradient(0, 0, size, 0)
  grad.addColorStop(0, '#BC6D29')
  grad.addColorStop(0.5, '#D3893E')
  grad.addColorStop(1, '#B66724')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  // Baked micro crust bubbles
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size
    const y = rng() * size
    ctx.fillStyle =
      rng() > 0.5 ? 'rgba(116, 52, 14, 0.2)' : 'rgba(232, 178, 114, 0.16)'
    ctx.beginPath()
    ctx.arc(x, y, 1 + rng() * 3.2, 0, Math.PI * 2)
    ctx.fill()
  }

  // Prominent rustic white flour dusting patches & cloudy stippling
  for (let i = 0; i < 48; i++) {
    const cx = rng() * size
    const cy = rng() * size
    const r = 16 + rng() * 34
    const flourPatch = ctx.createRadialGradient(cx, cy, 2, cx, cy, r)
    flourPatch.addColorStop(0, `rgba(250, 244, 234, ${0.28 + rng() * 0.25})`)
    flourPatch.addColorStop(1, 'rgba(250, 244, 234, 0)')
    ctx.fillStyle = flourPatch
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }

  for (let i = 0; i < 3000; i++) {
    const x = rng() * size
    const y = rng() * size
    ctx.fillStyle = `rgba(252, 247, 239, ${0.18 + rng() * 0.42})`
    ctx.beginPath()
    ctx.arc(x, y, 0.8 + rng() * 2.8, 0, Math.PI * 2)
    ctx.fill()
  }

  return toTexture(canvas, { srgb: true })
}

function buildSourdoughCrustTexture(): THREE.CanvasTexture {
  const size = 512
  const rng = createRng(7717)
  const { canvas, ctx } = makeCanvas(size, size)

  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.48,
    size * 0.06,
    size * 0.5,
    size * 0.5,
    size * 0.62,
  )
  grad.addColorStop(0, '#8B4216')
  grad.addColorStop(0.55, '#AF6124')
  grad.addColorStop(1, '#6C2F0E')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  // Deep Maillard blister spots
  for (let i = 0; i < 2200; i++) {
    const x = rng() * size
    const y = rng() * size
    ctx.fillStyle =
      rng() > 0.35 ? 'rgba(62, 22, 8, 0.24)' : 'rgba(218, 152, 86, 0.2)'
    ctx.beginPath()
    ctx.arc(x, y, 1.4 + rng() * 4.2, 0, Math.PI * 2)
    ctx.fill()
  }

  // Soft cloudy ambient flour halo around top crown
  for (let i = 0; i < 2600; i++) {
    const angle = rng() * Math.PI * 2
    const dist = (0.12 + rng() * 0.36) * size
    const x = size * 0.5 + Math.cos(angle) * dist
    const y = size * 0.5 + Math.sin(angle) * dist
    ctx.fillStyle = `rgba(248, 240, 228, ${0.12 + rng() * 0.28})`
    ctx.beginPath()
    ctx.arc(x, y, 0.9 + rng() * 3.2, 0, Math.PI * 2)
    ctx.fill()
  }

  // Painted radial wheat-leaf flour stencil across the left/center crown (no blocky squares)
  ctx.save()
  ctx.translate(size * 0.43, size * 0.5)
  ctx.rotate(-0.22)

  // Curved wheat stalk
  ctx.strokeStyle = 'rgba(250, 244, 234, 0.78)'
  ctx.lineWidth = 4.5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, -135)
  ctx.quadraticCurveTo(-18, 0, 4, 135)
  ctx.stroke()

  // Paired wheat-leaf flour grains
  const grainYOffsets = [-95, -55, -15, 25, 65, 102]
  for (const gy of grainYOffsets) {
    for (const side of [-1, 1]) {
      const gx = -8 + side * 26
      ctx.save()
      ctx.translate(gx, gy)
      ctx.rotate(side * 0.58)
      ctx.fillStyle = 'rgba(252, 247, 239, 0.84)'
      ctx.beginPath()
      ctx.ellipse(0, 0, 11, 24, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
  ctx.restore()

  // Fine speckled flour grain over the stencil so it looks dusted rather than painted
  for (let i = 0; i < 1600; i++) {
    const x = rng() * size
    const y = rng() * size
    ctx.fillStyle =
      rng() > 0.5 ? 'rgba(130, 62, 18, 0.14)' : 'rgba(252, 247, 239, 0.24)'
    ctx.beginPath()
    ctx.arc(x, y, 0.7 + rng() * 1.9, 0, Math.PI * 2)
    ctx.fill()
  }

  return toTexture(canvas, { srgb: true, clamp: true })
}

function buildDonutSugarTexture(): THREE.CanvasTexture {
  const size = 512
  const rng = createRng(8821)
  const { canvas, ctx } = makeCanvas(size, size)

  // Warm golden dough undertone fading into thick bright white powdered sugar across top dome
  const bandGrad = ctx.createLinearGradient(0, 0, 0, size)
  bandGrad.addColorStop(0, '#DB9041')
  bandGrad.addColorStop(0.16, '#F7EFE4')
  bandGrad.addColorStop(0.5, '#FFFFFF')
  bandGrad.addColorStop(0.84, '#F7EFE4')
  bandGrad.addColorStop(1, '#DB9041')
  ctx.fillStyle = bandGrad
  ctx.fillRect(0, 0, size, size)

  // Soft cloudy sugar clumps around transition edges
  for (let i = 0; i < 1200; i++) {
    const x = rng() * size
    const y = size * (0.08 + rng() * 0.84)
    const distFromCenter = Math.abs(y / size - 0.5) * 2
    const alpha = Math.max(0.18, 0.92 - distFromCenter * 0.65)
    ctx.fillStyle = `rgba(255, 254, 251, ${alpha})`
    ctx.beginPath()
    ctx.arc(x, y, 2 + rng() * 6, 0, Math.PI * 2)
    ctx.fill()
  }

  // Crisp fine matte powdered sugar crystal sparkles
  for (let i = 0; i < 4600; i++) {
    const x = rng() * size
    const y = rng() * size
    const isSugar = rng() > 0.14
    ctx.fillStyle = isSugar
      ? `rgba(255, 255, 255, ${0.45 + rng() * 0.5})`
      : `rgba(226, 174, 112, ${0.14 + rng() * 0.16})`
    ctx.beginPath()
    ctx.arc(x, y, 0.7 + rng() * 2.1, 0, Math.PI * 2)
    ctx.fill()
  }

  return toTexture(canvas, { srgb: true })
}

export function createBakeryTextureSet(): BakeryTextureSet {
  const { woodAlbedo, woodRoughness, woodBump } = buildWoodTextures()
  const emptyTrayText = buildEmptyTrayTextTexture()
  const milkCrust = buildMilkCrustTexture()
  const crumbSlice = buildCrumbSliceTexture()
  const briocheGlaze = buildBriocheGlazeTexture()
  const croissantFlaky = buildCroissantFlakyTexture()
  const cinnamonSwirl = buildCinnamonSwirlTexture()
  const baguetteFlour = buildBaguetteFlourTexture()
  const sourdoughCrust = buildSourdoughCrustTexture()
  const donutSugar = buildDonutSugarTexture()

  const allTextures: THREE.CanvasTexture[] = [
    woodAlbedo,
    woodRoughness,
    woodBump,
    emptyTrayText,
    milkCrust,
    crumbSlice,
    briocheGlaze,
    croissantFlaky,
    cinnamonSwirl,
    baguetteFlour,
    sourdoughCrust,
    donutSugar,
  ]

  return {
    woodAlbedo,
    woodRoughness,
    woodBump,
    emptyTrayText,
    milkCrust,
    crumbSlice,
    briocheGlaze,
    croissantFlaky,
    cinnamonSwirl,
    baguetteFlour,
    sourdoughCrust,
    donutSugar,
    dispose: () => {
      for (const tex of allTextures) {
        tex.dispose()
      }
    },
  }
}
