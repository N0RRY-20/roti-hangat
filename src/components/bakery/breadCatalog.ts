export type BreadCategory = 'Semua' | 'Roti Tawar' | 'Manis' | 'Pastry'

export type BreadId =
  | 'roti-tawar-susu'
  | 'roti-sobek-cokelat'
  | 'croissant-mentega'
  | 'cinnamon-roll'
  | 'baguette'
  | 'sourdough-bulat'
  | 'donat-gula'

export interface BreadItem {
  id: BreadId
  name: string
  price: number
  category: Exclude<BreadCategory, 'Semua'>
  image: string
  trayWidthPercent: number
}

export interface TrayItemInstance {
  instanceId: string
  breadId: BreadId
  slotIndex: number
  jitterX: number
  jitterY: number
  rotationDeg: number
  customXPercent?: number
  customYPercent?: number
}

export interface TraySlot2D {
  xPercent: number
  yPercent: number
  baseRotation: number
  scale: number
  zIndex: number
}

export type DeliveryMode = 'pickup' | 'delivery'

export interface PickupDateOption {
  id: string
  label: string
  sublabel: string
  fullLabel: string
}

export interface OrderItemLine {
  bread: BreadItem
  quantity: number
  subtotal: number
}

export interface OrderSummaryData {
  orderNumber: string
  createdAt: Date
  customerName: string
  deliveryMode: DeliveryMode
  address: string
  pickupDate: PickupDateOption
  pickupTimeSlot: string
  items: OrderItemLine[]
  totalItems: number
  totalPrice: number
}

export const BREAD_CATEGORIES: readonly BreadCategory[] = [
  'Semua',
  'Roti Tawar',
  'Manis',
  'Pastry',
]

export const BREAD_CATALOG: readonly BreadItem[] = [
  {
    id: 'roti-tawar-susu',
    name: 'Roti Tawar Susu',
    price: 18000,
    category: 'Roti Tawar',
    image: '/bakery/roti-tawar-susu.png',
    trayWidthPercent: 21,
  },
  {
    id: 'roti-sobek-cokelat',
    name: 'Roti Sobek Cokelat',
    price: 25000,
    category: 'Manis',
    image: '/bakery/roti-sobek-cokelat.png',
    trayWidthPercent: 22,
  },
  {
    id: 'croissant-mentega',
    name: 'Croissant Mentega',
    price: 22000,
    category: 'Pastry',
    image: '/bakery/croissant-mentega.png',
    trayWidthPercent: 21,
  },
  {
    id: 'cinnamon-roll',
    name: 'Cinnamon Roll',
    price: 20000,
    category: 'Manis',
    image: '/bakery/cinnamon-roll.png',
    trayWidthPercent: 18,
  },
  {
    id: 'baguette',
    name: 'Baguette',
    price: 16000,
    category: 'Roti Tawar',
    image: '/bakery/baguette.png',
    trayWidthPercent: 26,
  },
  {
    id: 'sourdough-bulat',
    name: 'Sourdough Bulat',
    price: 35000,
    category: 'Roti Tawar',
    image: '/bakery/sourdough-bulat.png',
    trayWidthPercent: 22,
  },
  {
    id: 'donat-gula',
    name: 'Donat Gula',
    price: 14000,
    category: 'Manis',
    image: '/bakery/donat-gula.png',
    trayWidthPercent: 17,
  },
]

export const BREAD_BY_ID: Record<BreadId, BreadItem> = {
  'roti-tawar-susu': BREAD_CATALOG[0],
  'roti-sobek-cokelat': BREAD_CATALOG[1],
  'croissant-mentega': BREAD_CATALOG[2],
  'cinnamon-roll': BREAD_CATALOG[3],
  baguette: BREAD_CATALOG[4],
  'sourdough-bulat': BREAD_CATALOG[5],
  'donat-gula': BREAD_CATALOG[6],
}

export const TRAY_SLOTS_2D: readonly TraySlot2D[] = [
  // Slots 0-5: balanced 3x2 bakery layout inside tray interior
  { xPercent: 26, yPercent: 34, baseRotation: -5, scale: 0.94, zIndex: 10 },
  { xPercent: 50, yPercent: 32, baseRotation: 2, scale: 0.95, zIndex: 11 },
  { xPercent: 74, yPercent: 35, baseRotation: 6, scale: 0.94, zIndex: 12 },
  { xPercent: 25, yPercent: 63, baseRotation: 4, scale: 1.03, zIndex: 20 },
  { xPercent: 50, yPercent: 65, baseRotation: -3, scale: 1.04, zIndex: 21 },
  { xPercent: 75, yPercent: 62, baseRotation: -6, scale: 1.02, zIndex: 22 },
  // Slots 6-11: natural stacked second layer with organic offsets
  { xPercent: 37, yPercent: 45, baseRotation: 8, scale: 0.98, zIndex: 30 },
  { xPercent: 63, yPercent: 46, baseRotation: -8, scale: 0.98, zIndex: 31 },
  { xPercent: 31, yPercent: 54, baseRotation: -9, scale: 1.01, zIndex: 32 },
  { xPercent: 69, yPercent: 54, baseRotation: 7, scale: 1.01, zIndex: 33 },
  { xPercent: 49, yPercent: 49, baseRotation: 3, scale: 1, zIndex: 34 },
  { xPercent: 56, yPercent: 39, baseRotation: -4, scale: 0.96, zIndex: 35 },
]

export const PICKUP_TIME_SLOTS: readonly string[] = [
  '06.00 - 09.00',
  '09.00 - 12.00',
  '13.00 - 16.00',
  '16.00 - 19.00',
]

export const WHATSAPP_STORE_NUMBER = '6281234567890'

const SHORT_DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const
const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const

export function formatRupiah(amount: number): string {
  const formatted = new Intl.NumberFormat('id-ID').format(Math.round(amount))
  return `Rp${formatted}`
}

export function generateInvoiceNumber(now: Date = new Date()): string {
  const yy = String(now.getFullYear()).slice(-2)
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  const suffix = String(Math.floor(100 + Math.random() * 900))
  return `INV-${yy}${mm}${dd}-${suffix}`
}

function formatIndonesianShortDate(date: Date): string {
  const dayName = SHORT_DAYS_ID[date.getDay()]
  const dayNum = date.getDate()
  const monthName = SHORT_MONTHS_ID[date.getMonth()]
  return `${dayName}, ${dayNum} ${monthName}`
}

export function formatIndonesianDateTime(date: Date): string {
  const shortDate = formatIndonesianShortDate(date)
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${shortDate} ${date.getFullYear()} · ${hours}.${minutes}`
}

export function getPickupDateOptions(
  referenceDate: Date = new Date(),
): PickupDateOption[] {
  const options: PickupDateOption[] = []

  for (let offset = 0; offset < 5; offset += 1) {
    const target = new Date(referenceDate)
    target.setDate(referenceDate.getDate() + offset)

    const year = target.getFullYear()
    const month = String(target.getMonth() + 1).padStart(2, '0')
    const day = String(target.getDate()).padStart(2, '0')
    const id = `${year}-${month}-${day}`
    const shortDate = formatIndonesianShortDate(target)

    if (offset === 0) {
      options.push({
        id,
        label: 'Secepatnya',
        sublabel: 'hari ini',
        fullLabel: `Secepatnya (hari ini, ${target.getDate()} ${SHORT_MONTHS_ID[target.getMonth()]})`,
      })
    } else if (offset === 1) {
      options.push({
        id,
        label: 'Besok',
        sublabel: shortDate,
        fullLabel: `Besok (${shortDate})`,
      })
    } else {
      options.push({
        id,
        label: shortDate,
        sublabel: `${target.getFullYear()}`,
        fullLabel: shortDate,
      })
    }
  }

  return options
}

export function buildWhatsAppUrl(order: OrderSummaryData): string {
  const deliveryLabel =
    order.deliveryMode === 'pickup'
      ? 'Ambil sendiri (Roti Hangat - Jl. Mawar No. 12)'
      : `Diantar ke ${order.address.trim()}`

  const itemLines = order.items
    .map(
      (line) =>
        `• ${line.quantity}× ${line.bread.name} — ${formatRupiah(line.subtotal)}`,
    )
    .join('\n')

  const message = [
    'Halo Roti Hangat! Saya sudah bayar QRIS dan ingin konfirmasi pesanan:',
    '',
    `No. Invoice: ${order.orderNumber}`,
    `Atas nama: ${order.customerName.trim()}`,
    `Jenis: ${deliveryLabel}`,
    `Waktu: ${order.pickupDate.fullLabel}, ${order.pickupTimeSlot}`,
    '',
    'Pesanan:',
    itemLines,
    '',
    `Total: ${formatRupiah(order.totalPrice)}`,
    'Status: Menunggu Konfirmasi Pembayaran',
    '',
    '(Saya lampirkan foto bukti bayar QRIS bersama pesan ini)',
  ].join('\n')

  return `https://wa.me/${WHATSAPP_STORE_NUMBER}?text=${encodeURIComponent(message)}`
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) {
    return ['']
  }

  const lines: string[] = []
  let current = ''

  for (const word of words) {
    if (!current) {
      current = word
      continue
    }
    const candidate = `${current} ${word}`
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = word
    }
  }

  if (current) {
    lines.push(current)
  }

  return lines
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + width - radius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius)
  ctx.lineTo(x + width, y + height - radius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  ctx.lineTo(x + radius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

export function downloadInvoicePng(order: OrderSummaryData): void {
  if (typeof document === 'undefined') {
    return
  }

  const scale = 2
  const logicalWidth = 460
  const outerPad = 24
  const cardX = outerPad
  const cardWidth = logicalWidth - outerPad * 2
  const innerPad = 24
  const contentWidth = cardWidth - innerPad * 2

  const measureCanvas = document.createElement('canvas')
  const measureCtx = measureCanvas.getContext('2d')
  if (!measureCtx) {
    return
  }

  measureCtx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif'
  const deliveryText =
    order.deliveryMode === 'pickup'
      ? 'Ambil sendiri'
      : `Diantar · ${order.address.trim()}`
  const deliveryLines = wrapCanvasText(measureCtx, deliveryText, 220)
  const timeLines = wrapCanvasText(
    measureCtx,
    `${order.pickupDate.fullLabel}, ${order.pickupTimeSlot}`,
    220,
  )

  const headerBlockHeight = 76
  const metaHeight =
    26 * 3 +
    Math.max(1, deliveryLines.length) * 18 +
    Math.max(1, timeLines.length) * 18 +
    24
  const itemsHeaderHeight = 28
  const itemsHeight = order.items.length * 28 + 16
  const totalHeight = 52
  const badgeHeight = 52
  const footerHeight = 56

  const cardHeight =
    headerBlockHeight +
    metaHeight +
    itemsHeaderHeight +
    itemsHeight +
    totalHeight +
    badgeHeight +
    footerHeight
  const logicalHeight = cardHeight + outerPad * 2

  const canvas = document.createElement('canvas')
  canvas.width = logicalWidth * scale
  canvas.height = logicalHeight * scale

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }

  ctx.scale(scale, scale)

  // Warm bakery cream backdrop
  ctx.fillStyle = '#F6EFE2'
  ctx.fillRect(0, 0, logicalWidth, logicalHeight)

  // Paper receipt card
  drawRoundedRect(ctx, cardX, outerPad, cardWidth, cardHeight, 18)
  ctx.fillStyle = '#FFFDF9'
  ctx.fill()
  ctx.lineWidth = 1
  ctx.strokeStyle = 'rgba(59, 35, 20, 0.14)'
  ctx.stroke()

  const leftX = cardX + innerPad
  const rightX = cardX + cardWidth - innerPad
  let cursorY = outerPad + 36

  // Brand & INVOICE title
  ctx.fillStyle = '#3B2314'
  ctx.font = '700 22px "Fraunces", Georgia, serif'
  ctx.textAlign = 'left'
  ctx.fillText('Roti Hangat', leftX, cursorY)

  ctx.fillStyle = '#8C5A3C'
  ctx.font = '700 12px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText('INVOICE', rightX, cursorY - 2)

  cursorY += 22
  ctx.strokeStyle = 'rgba(59, 35, 20, 0.14)'
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.moveTo(leftX, cursorY)
  ctx.lineTo(rightX, cursorY)
  ctx.stroke()
  ctx.setLineDash([])

  cursorY += 26

  const drawMetaRow = (label: string, valueLines: string[]): void => {
    ctx.textAlign = 'left'
    ctx.fillStyle = '#7A5B47'
    ctx.font = '500 12px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText(label, leftX, cursorY)

    ctx.textAlign = 'right'
    ctx.fillStyle = '#3B2314'
    ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif'
    for (const [idx, textLine] of valueLines.entries()) {
      ctx.fillText(textLine, rightX, cursorY + idx * 17)
    }
    cursorY += Math.max(1, valueLines.length) * 18 + 6
  }

  drawMetaRow('No. pesanan', [order.orderNumber])
  drawMetaRow('Tanggal', [formatIndonesianDateTime(order.createdAt)])
  drawMetaRow('Atas nama', [order.customerName.trim()])
  drawMetaRow('Jenis', deliveryLines)
  drawMetaRow('Waktu ambil', timeLines)

  cursorY += 6
  ctx.strokeStyle = 'rgba(59, 35, 20, 0.14)'
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.moveTo(leftX, cursorY)
  ctx.lineTo(rightX, cursorY)
  ctx.stroke()
  ctx.setLineDash([])

  cursorY += 22

  // Item table headers
  ctx.fillStyle = '#8C5A3C'
  ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('ITEM', leftX, cursorY)
  ctx.textAlign = 'right'
  ctx.fillText('SUBTOTAL', rightX, cursorY)

  cursorY += 22
  for (const line of order.items) {
    ctx.textAlign = 'left'
    ctx.fillStyle = '#3B2314'
    ctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText(`${line.quantity}× ${line.bread.name}`, leftX, cursorY)

    ctx.textAlign = 'right'
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif'
    ctx.fillText(formatRupiah(line.subtotal), rightX, cursorY)
    cursorY += 28
  }

  cursorY += 2
  ctx.strokeStyle = 'rgba(59, 35, 20, 0.14)'
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.moveTo(leftX, cursorY)
  ctx.lineTo(rightX, cursorY)
  ctx.stroke()
  ctx.setLineDash([])

  cursorY += 28
  ctx.textAlign = 'left'
  ctx.fillStyle = '#3B2314'
  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText('Total', leftX, cursorY)

  ctx.textAlign = 'right'
  ctx.font = '700 18px "Fraunces", Georgia, serif'
  ctx.fillText(formatRupiah(order.totalPrice), rightX, cursorY)

  cursorY += 24
  // Status badge
  const badgeText = 'MENUNGGU KONFIRMASI PEMBAYARAN'
  const badgeHeightPx = 30
  drawRoundedRect(ctx, leftX, cursorY, contentWidth, badgeHeightPx, 8)
  ctx.fillStyle = '#FDF4E3'
  ctx.fill()
  ctx.strokeStyle = 'rgba(180, 114, 34, 0.35)'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = '#925812'
  ctx.font = '700 10.5px "Plus Jakarta Sans", system-ui, sans-serif'
  ctx.fillText(badgeText, leftX + contentWidth / 2, cursorY + 19)

  cursorY += badgeHeightPx + 24
  ctx.fillStyle = '#7A5B47'
  ctx.font = '400 11px "Plus Jakarta Sans", system-ui, sans-serif'
  const footerLines = wrapCanvasText(
    ctx,
    'Kirim invoice ini bersama foto bukti bayar lewat WhatsApp · Roti Hangat - Jl. Mawar No. 12',
    contentWidth,
  )
  for (const [idx, textLine] of footerLines.entries()) {
    ctx.fillText(textLine, leftX + contentWidth / 2, cursorY + idx * 15)
  }

  const dataUrl = canvas.toDataURL('image/png')
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = `invoice-${order.orderNumber}.png`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
