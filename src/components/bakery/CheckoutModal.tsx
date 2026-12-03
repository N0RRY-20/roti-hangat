import { useEffect, useRef, useState } from 'react'
import {
  PICKUP_TIME_SLOTS,
  buildWhatsAppUrl,
  downloadInvoicePng,
  formatIndonesianDateTime,
  formatRupiah,
  generateInvoiceNumber,
  getPickupDateOptions,
} from './breadCatalog'
import type {
  BreadId,
  DeliveryMode,
  OrderItemLine,
  OrderSummaryData,
} from './breadCatalog'

interface CheckoutModalProps {
  isOpen: boolean
  items: readonly OrderItemLine[]
  totalItems: number
  totalPrice: number
  onAddBread: (breadId: BreadId) => void
  onRemoveBread: (breadId: BreadId) => void
  onClose: () => void
  onStartNewOrder: () => void
}

type CheckoutStep = 1 | 2 | 3

interface QrCell {
  row: number
  col: number
}

function buildDeterministicQrCells(seedText: string): QrCell[] {
  const size = 25
  const grid: number[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => -1),
  )

  const setFinder = (topRow: number, leftCol: number): void => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = topRow + r
        const cc = leftCol + c
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) {
          continue
        }
        if (r === -1 || r === 7 || c === -1 || c === 7) {
          grid[rr][cc] = 0
        } else if (
          r === 0 ||
          r === 6 ||
          c === 0 ||
          c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          grid[rr][cc] = 1
        } else {
          grid[rr][cc] = 0
        }
      }
    }
  }

  setFinder(0, 0)
  setFinder(0, size - 7)
  setFinder(size - 7, 0)

  // Alignment pattern (5x5) at (16..20, 16..20)
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      const isDark =
        r === 0 || r === 4 || c === 0 || c === 4 || (r === 2 && c === 2)
      grid[16 + r][16 + c] = isDark ? 1 : 0
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    const bit = i % 2 === 0 ? 1 : 0
    if (grid[6][i] === -1) grid[6][i] = bit
    if (grid[i][6] === -1) grid[i][6] = bit
  }

  // Clear center logo box for crisp QRIS mark (rows 9..15, cols 9..15)
  for (let r = 9; r <= 15; r += 1) {
    for (let c = 9; c <= 15; c += 1) {
      grid[r][c] = 0
    }
  }

  // Deterministic PRNG seeded by invoice + total
  let state = 2166136261
  for (let i = 0; i < seedText.length; i += 1) {
    state ^= seedText.charCodeAt(i)
    state = Math.imul(state, 16777619)
  }

  const nextBit = (): number => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) % 100 < 52 ? 1 : 0
  }

  const cells: QrCell[] = []
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const value = grid[r][c] === -1 ? nextBit() : grid[r][c]
      if (value === 1) {
        cells.push({ row: r, col: c })
      }
    }
  }

  return cells
}

const STEP_ITEMS: ReadonlyArray<{ step: CheckoutStep; label: string }> = [
  { step: 1, label: 'Pesanan' },
  { step: 2, label: 'Bayar' },
  { step: 3, label: 'Kirim' },
]

export function CheckoutModal({
  isOpen,
  items,
  totalItems,
  totalPrice,
  onAddBread,
  onRemoveBread,
  onClose,
  onStartNewOrder,
}: CheckoutModalProps) {
  const [step, setStep] = useState<CheckoutStep>(1)
  const [customerName, setCustomerName] = useState('')
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('pickup')
  const [address, setAddress] = useState('')
  const [dateOptions, setDateOptions] = useState<
    ReturnType<typeof getPickupDateOptions>
  >([])
  const [selectedDateId, setSelectedDateId] = useState<string>('')
  const [pickupTimeSlot, setPickupTimeSlot] = useState<string>(
    PICKUP_TIME_SLOTS[0],
  )
  const [orderNumber, setOrderNumber] = useState<string>('')
  const [createdAt, setCreatedAt] = useState<Date | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const addressInputRef = useRef<HTMLTextAreaElement | null>(null)

  // Initialize fresh session metadata each time modal opens on client
  useEffect(() => {
    if (!isOpen) {
      return
    }
    const now = new Date()
    const freshDates = getPickupDateOptions(now)
    setDateOptions(freshDates)
    setSelectedDateId((prev) =>
      freshDates.some((opt) => opt.id === prev) ? prev : freshDates[0].id,
    )
    setOrderNumber((prev) => prev || generateInvoiceNumber(now))
    setCreatedAt((prev) => prev ?? now)
    setStep(1)
    setFormError(null)
  }, [isOpen])

  // Lock body scroll & bind Escape key while open
  useEffect(() => {
    if (!isOpen) {
      return
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) {
    return null
  }

  const activeDateOptions =
    dateOptions.length > 0 ? dateOptions : getPickupDateOptions()
  const selectedDate =
    activeDateOptions.find((opt) => opt.id === selectedDateId) ??
    activeDateOptions[0]

  const activeOrderNumber = orderNumber || 'INV-000000-000'
  const activeCreatedAt = createdAt ?? new Date()
  const qrCells = buildDeterministicQrCells(
    `${activeOrderNumber}:${totalPrice}`,
  )

  const orderSummary: OrderSummaryData = {
    orderNumber: activeOrderNumber,
    createdAt: activeCreatedAt,
    customerName: customerName.trim(),
    deliveryMode,
    address: address.trim(),
    pickupDate: selectedDate,
    pickupTimeSlot,
    items: [...items],
    totalItems,
    totalPrice,
  }

  const handleProceedToQris = (): void => {
    if (totalItems === 0) {
      setFormError('Pilih minimal satu roti terlebih dahulu.')
      return
    }
    if (customerName.trim() === '') {
      setFormError('Isi nama kamu dulu sebelum lanjut ke pembayaran QRIS.')
      nameInputRef.current?.focus()
      return
    }
    if (deliveryMode === 'delivery' && address.trim() === '') {
      setFormError('Isi alamat lengkap untuk pengantaran ya.')
      addressInputRef.current?.focus()
      return
    }

    setFormError(null)
    setStep(2)
  }

  const handleConfirmPaid = (): void => {
    setCreatedAt(new Date())
    setStep(3)
  }

  const handleResetAndClose = (): void => {
    setStep(1)
    setCustomerName('')
    setDeliveryMode('pickup')
    setAddress('')
    setPickupTimeSlot(PICKUP_TIME_SLOTS[0])
    setOrderNumber('')
    setFormError(null)
    onStartNewOrder()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Tutup jendela pesanan"
        onClick={onClose}
        className="fixed inset-0 cursor-pointer bg-[#25150B]/55 backdrop-blur-[2px]"
      />

      {/* Modal sheet */}
      <div className="relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#3B2314]/12 bg-[#F6EFE2] text-[#3B2314] shadow-[0_24px_60px_rgba(37,21,11,0.35)] sm:max-w-lg sm:rounded-3xl">
        {/* Top header + 3-step progress bar */}
        <header className="border-b border-[#3B2314]/10 bg-[#F6EFE2] px-5 pb-4 pt-5 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C5A3C]">
                Roti Hangat
              </p>
              <h2
                id="checkout-modal-title"
                className="font-serif-display text-xl font-bold leading-tight text-[#3B2314] sm:text-2xl"
              >
                {step === 1
                  ? 'Pesananmu'
                  : step === 2
                    ? 'Bayar pakai QRIS'
                    : 'Kirim ke WhatsApp'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#3B2314]/12 bg-white/80 text-lg leading-none text-[#3B2314] hover:bg-white"
            >
              ×
            </button>
          </div>

          {/* 3-step progress bar */}
          <nav
            aria-label="Tahapan pemesanan"
            className="mt-4 flex items-center justify-between gap-2"
          >
            {STEP_ITEMS.map((entry, idx) => {
              const isCompleted = step > entry.step
              const isCurrent = step === entry.step

              return (
                <div
                  key={entry.step}
                  className="flex flex-1 items-center last:flex-none"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`tabular-nums-crisp flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        isCompleted
                          ? 'bg-[#2E8B57] text-white'
                          : isCurrent
                            ? 'bg-[#3B2314] text-[#F6EFE2]'
                            : 'bg-[#3B2314]/10 text-[#7A5B47]'
                      }`}
                    >
                      {isCompleted ? (
                        <svg
                          viewBox="0 0 16 16"
                          className="h-3.5 w-3.5 fill-none stroke-current"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                        </svg>
                      ) : (
                        entry.step
                      )}
                    </span>
                    <span
                      className={`whitespace-nowrap text-xs font-semibold ${
                        isCompleted
                          ? 'text-[#2E8B57]'
                          : isCurrent
                            ? 'text-[#3B2314]'
                            : 'text-[#7A5B47]'
                      }`}
                    >
                      {entry.label}
                    </span>
                  </div>

                  {idx < STEP_ITEMS.length - 1 ? (
                    <div
                      aria-hidden="true"
                      className={`mx-2 h-px flex-1 ${
                        step > entry.step ? 'bg-[#2E8B57]' : 'bg-[#3B2314]/15'
                      }`}
                    />
                  ) : null}
                </div>
              )
            })}
          </nav>
        </header>

        {/* Scrollable step content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {step === 1 ? (
            <>
              {items.length === 0 ? (
                <div className="rounded-2xl border border-[#3B2314]/10 bg-[#FFFDF9] p-6 text-center">
                  <p className="font-serif-display text-lg font-semibold text-[#3B2314]">
                    Nampanmu masih kosong
                  </p>
                  <p className="mt-1 text-sm text-[#7A5B47]">
                    Tambahkan roti hangat dulu sebelum melanjutkan pembayaran.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-4 cursor-pointer rounded-full bg-[#3B2314] px-5 py-2.5 text-sm font-semibold text-[#F6EFE2] hover:bg-[#53331E]"
                  >
                    Pilih Roti
                  </button>
                </div>
              ) : (
                <>
                  {/* Itemized list */}
                  <div className="divide-y divide-[#3B2314]/8 rounded-2xl border border-[#3B2314]/10 bg-[#FFFDF9]">
                    {items.map((line) => (
                      <div
                        key={line.bread.id}
                        className="flex items-center gap-3 p-3.5"
                      >
                        <img
                          src={line.bread.image}
                          alt={line.bread.name}
                          className="h-12 w-12 shrink-0 object-contain drop-shadow-[0_4px_6px_rgba(59,35,20,0.16)]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#3B2314]">
                            {line.bread.name}
                          </p>
                          <p className="tabular-nums-crisp text-xs text-[#7A5B47]">
                            {formatRupiah(line.bread.price)} × {line.quantity} ·{' '}
                            <span className="font-semibold text-[#3B2314]">
                              {formatRupiah(line.subtotal)}
                            </span>
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onRemoveBread(line.bread.id)}
                            aria-label={`Kurangi ${line.bread.name}`}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#F6EFE2] text-sm font-bold text-[#3B2314] hover:bg-[#3B2314] hover:text-[#F6EFE2]"
                          >
                            −
                          </button>
                          <span className="tabular-nums-crisp w-6 text-center text-xs font-bold">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onAddBread(line.bread.id)}
                            aria-label={`Tambah ${line.bread.name}`}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#F6EFE2] text-sm font-bold text-[#3B2314] hover:bg-[#3B2314] hover:text-[#F6EFE2]"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Customer name */}
                  <div>
                    <label
                      htmlFor="customer-name-input"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#6D4C38]"
                    >
                      Nama kamu <span className="text-[#C94A38]">*</span>
                    </label>
                    <input
                      ref={nameInputRef}
                      id="customer-name-input"
                      type="text"
                      value={customerName}
                      onChange={(event) => {
                        setCustomerName(event.target.value)
                        if (formError) setFormError(null)
                      }}
                      placeholder="Contoh: Nadia"
                      className="w-full rounded-xl border border-[#3B2314]/15 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B2314] placeholder:text-[#9D7F6B] focus:border-[#3B2314] focus:outline-none"
                    />
                  </div>

                  {/* Delivery mode */}
                  <div>
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#6D4C38]">
                      Diambil atau diantar?
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDeliveryMode('pickup')
                          if (formError) setFormError(null)
                        }}
                        className={`cursor-pointer rounded-xl border px-3.5 py-2.5 text-left ${
                          deliveryMode === 'pickup'
                            ? 'border-[#3B2314] bg-[#3B2314] text-[#F6EFE2] shadow-sm'
                            : 'border-[#3B2314]/14 bg-[#FFFDF9] text-[#3B2314] hover:border-[#3B2314]/35'
                        }`}
                      >
                        <span className="block text-sm font-semibold">
                          Ambil sendiri
                        </span>
                        <span
                          className={`block text-[11px] ${
                            deliveryMode === 'pickup'
                              ? 'text-[#F6EFE2]/75'
                              : 'text-[#7A5B47]'
                          }`}
                        >
                          Jl. Mawar No. 12
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDeliveryMode('delivery')
                          if (formError) setFormError(null)
                        }}
                        className={`cursor-pointer rounded-xl border px-3.5 py-2.5 text-left ${
                          deliveryMode === 'delivery'
                            ? 'border-[#3B2314] bg-[#3B2314] text-[#F6EFE2] shadow-sm'
                            : 'border-[#3B2314]/14 bg-[#FFFDF9] text-[#3B2314] hover:border-[#3B2314]/35'
                        }`}
                      >
                        <span className="block text-sm font-semibold">
                          Diantar
                        </span>
                        <span
                          className={`block text-[11px] ${
                            deliveryMode === 'delivery'
                              ? 'text-[#F6EFE2]/75'
                              : 'text-[#7A5B47]'
                          }`}
                        >
                          Kurir lokal hangat
                        </span>
                      </button>
                    </div>

                    {deliveryMode === 'delivery' ? (
                      <div className="mt-2.5">
                        <label
                          htmlFor="delivery-address-input"
                          className="sr-only"
                        >
                          Alamat pengantaran
                        </label>
                        <textarea
                          ref={addressInputRef}
                          id="delivery-address-input"
                          rows={2}
                          value={address}
                          onChange={(event) => {
                            setAddress(event.target.value)
                            if (formError) setFormError(null)
                          }}
                          placeholder="Tulis alamat lengkap & patokan rumah..."
                          className="w-full resize-none rounded-xl border border-[#3B2314]/15 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#3B2314] placeholder:text-[#9D7F6B] focus:border-[#3B2314] focus:outline-none"
                        />
                      </div>
                    ) : null}
                  </div>

                  {/* Pickup date pills */}
                  <div>
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#6D4C38]">
                      Tanggal ambil
                    </p>
                    <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                      {activeDateOptions.map((opt) => {
                        const isSelected = selectedDate.id === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSelectedDateId(opt.id)}
                            className={`shrink-0 cursor-pointer rounded-xl border px-3 py-2 text-left ${
                              isSelected
                                ? 'border-[#3B2314] bg-[#3B2314] text-[#F6EFE2]'
                                : 'border-[#3B2314]/14 bg-[#FFFDF9] text-[#3B2314] hover:border-[#3B2314]/35'
                            }`}
                          >
                            <span className="block whitespace-nowrap text-xs font-semibold">
                              {opt.label}
                            </span>
                            <span
                              className={`block whitespace-nowrap text-[11px] ${
                                isSelected
                                  ? 'text-[#F6EFE2]/75'
                                  : 'text-[#7A5B47]'
                              }`}
                            >
                              {opt.sublabel}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Pickup time slots */}
                  <div>
                    <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#6D4C38]">
                      Jam {deliveryMode === 'pickup' ? 'ambil' : 'antar'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {PICKUP_TIME_SLOTS.map((slot) => {
                        const isSelected = pickupTimeSlot === slot
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setPickupTimeSlot(slot)}
                            className={`tabular-nums-crisp cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold ${
                              isSelected
                                ? 'border-[#3B2314] bg-[#3B2314] text-[#F6EFE2]'
                                : 'border-[#3B2314]/14 bg-[#FFFDF9] text-[#3B2314] hover:border-[#3B2314]/35'
                            }`}
                          >
                            {slot}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {formError ? (
                    <p
                      role="alert"
                      className="rounded-xl border border-[#C94A38]/25 bg-[#FDF1EE] px-3.5 py-2.5 text-xs font-medium text-[#9F2E1E]"
                    >
                      {formError}
                    </p>
                  ) : null}

                  {/* Total summary */}
                  <div className="flex items-center justify-between rounded-2xl bg-[#EDE2CE]/75 px-4 py-3.5">
                    <div>
                      <p className="text-xs font-medium text-[#6D4C38]">
                        Total ({totalItems} roti)
                      </p>
                      <p className="font-serif-display tabular-nums-crisp text-xl font-bold text-[#3B2314]">
                        {formatRupiah(totalPrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleProceedToQris}
                      className="cursor-pointer rounded-full bg-[#3B2314] px-4 py-2.5 text-sm font-semibold text-[#F6EFE2] hover:bg-[#53331E] active:scale-[0.98]"
                    >
                      Lanjut Bayar QRIS →
                    </button>
                  </div>
                </>
              )}
            </>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <div className="text-center">
                <p className="text-xs font-semibold tracking-wide text-[#7A5B47]">
                  Invoice{' '}
                  <span className="tabular-nums-crisp text-[#3B2314]">
                    {activeOrderNumber}
                  </span>
                </p>
                <p className="font-serif-display tabular-nums-crisp mt-1 text-3xl font-bold text-[#3B2314]">
                  {formatRupiah(totalPrice)}
                </p>
              </div>

              {/* Sharp white QRIS card */}
              <div className="mx-auto max-w-[268px] rounded-2xl border border-[#3B2314]/12 bg-white p-5 shadow-[0_12px_30px_rgba(59,35,20,0.08)]">
                <div className="relative aspect-square w-full">
                  <svg
                    viewBox="-1 -1 27 27"
                    shapeRendering="crispEdges"
                    role="img"
                    aria-label={`Kode QRIS untuk pembayaran ${activeOrderNumber}`}
                    className="h-full w-full text-[#1B120C]"
                  >
                    <rect x="-1" y="-1" width="27" height="27" fill="#FFFFFF" />
                    {qrCells.map((cell) => (
                      <rect
                        key={`${cell.row}-${cell.col}`}
                        x={cell.col}
                        y={cell.row}
                        width={1}
                        height={1}
                        fill="currentColor"
                      />
                    ))}
                  </svg>

                  {/* Red-white QRIS center badge */}
                  <div
                    aria-hidden="true"
                    className="shadow-xs absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md border border-[#D92D20]/30 bg-white px-2 py-1"
                  >
                    <span className="block text-[11px] font-extrabold leading-none tracking-wider text-[#D92D20]">
                      QRIS
                    </span>
                  </div>
                </div>

                <p className="mt-3 text-center text-[11px] font-medium text-[#7A5B47]">
                  QRIS Demo · Roti Hangat
                </p>
              </div>

              <div className="rounded-xl border border-[#3B2314]/10 bg-[#FFFDF9] p-3.5 text-center">
                <p className="text-xs text-[#7A5B47]">
                  Nama penerima yang harus muncul di aplikasimu
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#3B2314]">
                  Roti Hangat
                </p>
              </div>

              <div
                role="alert"
                className="rounded-xl border border-[#C94A38]/25 bg-[#FDF1EE] p-3.5 text-xs font-medium leading-relaxed text-[#9F2E1E]"
              >
                Kalau namanya berbeda, jangan lanjut bayar dan hubungi kami
                lewat WhatsApp.
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="cursor-pointer rounded-full border border-[#3B2314]/15 bg-white px-4 py-2.5 text-xs font-semibold text-[#3B2314] hover:bg-[#EDE2CE] sm:text-sm"
                >
                  ← Kembali
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPaid}
                  className="flex-1 cursor-pointer rounded-full bg-[#3B2314] px-4 py-2.5 text-xs font-semibold text-[#F6EFE2] hover:bg-[#53331E] active:scale-[0.98] sm:text-sm"
                >
                  Saya Sudah Bayar · Lihat Invoice →
                </button>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              {/* Styled receipt card */}
              <div className="rounded-2xl border border-[#3B2314]/12 bg-[#FFFDF9] p-5 shadow-sm">
                <div className="flex items-baseline justify-between border-b border-dashed border-[#3B2314]/20 pb-3">
                  <span className="font-serif-display text-lg font-bold text-[#3B2314]">
                    Roti Hangat
                  </span>
                  <span className="text-xs font-bold tracking-widest text-[#8C5A3C]">
                    INVOICE
                  </span>
                </div>

                <dl className="mt-3.5 space-y-2 text-xs">
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7A5B47]">No. pesanan</dt>
                    <dd className="tabular-nums-crisp text-right font-semibold text-[#3B2314]">
                      {orderSummary.orderNumber}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7A5B47]">Tanggal</dt>
                    <dd className="tabular-nums-crisp text-right font-semibold text-[#3B2314]">
                      {formatIndonesianDateTime(orderSummary.createdAt)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7A5B47]">Atas nama</dt>
                    <dd className="text-right font-semibold text-[#3B2314]">
                      {orderSummary.customerName}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7A5B47]">Jenis</dt>
                    <dd className="text-right font-semibold text-[#3B2314]">
                      {orderSummary.deliveryMode === 'pickup'
                        ? 'Ambil sendiri'
                        : `Diantar (${orderSummary.address})`}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-[#7A5B47]">Waktu ambil</dt>
                    <dd className="text-right font-semibold text-[#3B2314]">
                      {orderSummary.pickupDate.fullLabel},{' '}
                      {orderSummary.pickupTimeSlot}
                    </dd>
                  </div>
                </dl>

                <div className="my-3.5 border-t border-dashed border-[#3B2314]/20" />

                <div className="mb-2 flex justify-between text-[10px] font-bold uppercase tracking-wider text-[#8C5A3C]">
                  <span>ITEM</span>
                  <span>SUBTOTAL</span>
                </div>

                <ul className="space-y-1.5 text-xs">
                  {orderSummary.items.map((line) => (
                    <li
                      key={line.bread.id}
                      className="flex items-baseline justify-between gap-3"
                    >
                      <span className="text-[#3B2314]">
                        {line.quantity}× {line.bread.name}
                      </span>
                      <span className="tabular-nums-crisp shrink-0 font-semibold text-[#3B2314]">
                        {formatRupiah(line.subtotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="my-3.5 border-t border-dashed border-[#3B2314]/20" />

                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-bold text-[#3B2314]">
                    Total
                  </span>
                  <span className="font-serif-display tabular-nums-crisp text-xl font-bold text-[#3B2314]">
                    {formatRupiah(orderSummary.totalPrice)}
                  </span>
                </div>

                <div className="mt-3.5 rounded-lg border border-[#B47222]/30 bg-[#FDF4E3] px-3 py-2 text-center">
                  <span className="text-[11px] font-bold tracking-wide text-[#925812]">
                    MENUNGGU KONFIRMASI PEMBAYARAN
                  </span>
                </div>

                <p className="mt-3 text-center text-[11px] leading-relaxed text-[#7A5B47]">
                  Kirim invoice ini bersama foto bukti bayar lewat WhatsApp ·
                  Roti Hangat - Jl. Mawar No. 12
                </p>
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => downloadInvoicePng(orderSummary)}
                  className="w-full cursor-pointer rounded-full border border-[#3B2314]/15 bg-white px-4 py-2.5 text-sm font-semibold text-[#3B2314] hover:bg-[#EDE2CE]"
                >
                  Unduh Invoice (PNG)
                </button>

                <a
                  href={buildWhatsAppUrl(orderSummary)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full rounded-full bg-[#1F8B4C] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[#19743E]"
                >
                  Kirim ke WhatsApp
                </a>
              </div>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="w-full cursor-pointer rounded-full py-2.5 text-xs font-semibold text-[#6D4C38] hover:bg-[#3B2314]/5 hover:text-[#3B2314]"
              >
                Buat Pesanan Baru
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
