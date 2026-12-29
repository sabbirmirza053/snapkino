'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Copy, Loader2, Tag, X } from 'lucide-react'
import { toast } from 'sonner'
import { useCart } from '@/components/store/cart-context'
import { FreeDeliveryBar } from '@/components/store/free-delivery-bar'
import { BD_DISTRICTS, BD_PHONE_REGEX, formatBDT } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { PaymentMethod, ShippingZone } from '@/lib/types'

const inputClass =
  'w-full rounded-xl border bg-card px-3 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/30 aria-[invalid=true]:border-destructive'

function Field({ label, id, error, children, hint }: { label: string; id: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export function CheckoutForm({
  zones,
  methods,
  freeThreshold,
}: {
  zones: ShippingZone[]
  methods: PaymentMethod[]
  freeThreshold: number
}) {
  const router = useRouter()
  const { lines, subtotal, clear, hydrated, refresh } = useCart()
  const [zone, setZone] = useState(zones[0]?.code ?? '')
  const [method, setMethod] = useState(methods[0]?.code ?? '')
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState<{ code: string; discount: number; label: string; forSubtotal: number } | null>(null)
  const [district, setDistrict] = useState('')
  const [bagState, setBagState] = useState<'checking' | 'ok' | 'failed'>('checking')
  const [couponError, setCouponError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [couponLoading, setCouponLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [idempotencyKey] = useState(() => crypto.randomUUID())

  const selectedZone = zones.find((z) => z.code === zone)
  const selectedMethod = methods.find((m) => m.code === method)
  const discount = coupon ? Math.min(coupon.discount, subtotal) : 0
  const afterDiscount = subtotal - discount
  const shipping = freeThreshold > 0 && afterDiscount >= freeThreshold ? 0 : (selectedZone?.fee ?? 0)
  const total = Math.round((afterDiscount + shipping) * 100) / 100
  const couponStale = !!coupon && coupon.forSubtotal !== subtotal
  const zoneBlocked = (code: string) => code === 'inside_dhaka' && district !== '' && district !== 'Dhaka'
  const zoneOk = !!selectedZone && !zoneBlocked(zone)

  const checkBag = useCallback(async () => {
    setBagState('checking')
    setBagState((await refresh()) ? 'ok' : 'failed')
  }, [refresh])

  useEffect(() => {
    if (hydrated) void checkBag()
  }, [hydrated, checkBag])

  // Zones and the free-delivery limit may have changed since the page loaded.
  useEffect(() => {
    router.refresh()
  }, [router])

  // Recalculate the coupon whenever the bag changes.
  const couponCode = coupon?.code
  useEffect(() => {
    if (!couponCode || !couponStale || subtotal <= 0) return
    let ignore = false
    setCouponError(false)
    fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: couponCode, subtotal }),
    })
      .then(async (res) => {
        const data = await res.json()
        if (ignore) return
        if (res.ok) setCoupon({ ...data, forSubtotal: subtotal })
        else if (res.status === 400) {
          setCoupon(null)
          toast.error(data.error)
        } else setCouponError(true)
      })
      .catch(() => {
        if (!ignore) setCouponError(true)
      })
    return () => {
      ignore = true
    }
  }, [couponCode, couponStale, subtotal, retry])

  function chooseDistrict(value: string) {
    setDistrict(value)
    const preferred = value === 'Dhaka'
      ? zones.find((z) => z.code === 'inside_dhaka')
      : zones.find((z) => z.code === 'outside_dhaka') ?? zones.find((z) => z.code !== 'inside_dhaka')
    setZone(preferred?.code ?? (value === 'Dhaka' ? zones[0]?.code ?? '' : ''))
  }

  async function applyCoupon() {
    if (!couponInput.trim()) return
    setCouponLoading(true)
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput, subtotal }),
      })
      const data = await res.json()
      if (!res.ok) {
        setCoupon(null)
        toast.error(data.error)
      } else {
        setCoupon({ ...data, forSubtotal: subtotal })
        toast.success(`Coupon ${data.code} applied: ${data.label}`)
      }
    } catch {
      toast.error('Could not check the coupon. Please try again.')
    } finally {
      setCouponLoading(false)
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (bagState !== 'ok' || couponStale || !zoneOk) return
    setFormError('')
    const fd = new FormData(e.currentTarget)
    const payload = Object.fromEntries(fd.entries()) as Record<string, string>

    const errs: Record<string, string> = {}
    if ((payload.customer_name ?? '').trim().length < 2) errs.customer_name = 'Enter your full name.'
    if (!BD_PHONE_REGEX.test(payload.phone ?? '')) errs.phone = 'Enter a valid BD number like 01712345678.'
    if (!payload.district) errs.district = 'Choose your district.'
    if ((payload.thana ?? '').trim().length < 2) errs.thana = 'Enter your thana / area.'
    if ((payload.address ?? '').trim().length < 8) errs.address = 'Enter your full address.'
    if (selectedMethod?.requires_trx) {
      if (!/^[A-Za-z0-9]{6,20}$/.test(payload.trx_id ?? '')) errs.trx_id = 'Enter the TrxID from your payment SMS.'
      if (!BD_PHONE_REGEX.test(payload.payer_number ?? '')) errs.payer_number = 'Enter the number you paid from.'
    }
    setFieldErrors(errs)
    if (Object.keys(errs).length) {
      setFormError('Please fix the highlighted fields.')
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          shipping_zone: zone,
          payment_method: method,
          coupon_code: coupon?.code ?? '',
          expected_total: total,
          idempotency_key: idempotencyKey,
          items: lines.map((l) => ({ product_id: l.productId, size: l.size, color: l.color, quantity: l.quantity })),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFieldErrors(data.fields ?? {})
        setFormError(data.error ?? 'Could not place your order.')
        if (data.code === 'PRICE_CHANGED' || res.status === 409) {
          void checkBag()
          setCoupon((c) => (c ? { ...c, forSubtotal: -1 } : c))
          router.refresh()
        }
        return
      }
      clear()
      router.push(`/order/${data.orderNumber}?t=${data.accessToken}`)
    } catch {
      setFormError('Network error. Your order was not placed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (lines.length === 0) {
    return (
      <div className="glass flex flex-col items-center gap-4 rounded-3xl border p-10 text-center">
        <p className="font-display text-xl font-semibold">Your bag is empty</p>
        <Link href="/#catalog" className="rounded-full bg-primary px-5 py-2.5 font-semibold text-primary-foreground">
          Browse the collection
        </Link>
      </div>
    )
  }

  const err = (k: string) => ({ 'aria-invalid': !!fieldErrors[k], 'aria-describedby': fieldErrors[k] ? `${k}-error` : undefined })

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-6">
        <section className="glass flex flex-col gap-4 rounded-3xl border p-5 md:p-6" aria-labelledby="delivery-heading">
          <h2 id="delivery-heading" className="font-display text-lg font-bold">Delivery details</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Full Name" id="customer_name" error={fieldErrors.customer_name}>
              <input id="customer_name" name="customer_name" autoComplete="name" maxLength={80} className={inputClass} {...err('customer_name')} />
            </Field>
            <Field label="Phone" id="phone" error={fieldErrors.phone} hint="11 digits, e.g. 01712345678">
              <input id="phone" name="phone" type="tel" inputMode="numeric" autoComplete="tel" maxLength={11} placeholder="01XXXXXXXXX" className={inputClass} {...err('phone')} />
            </Field>
            <Field label="District" id="district" error={fieldErrors.district}>
              <select id="district" name="district" value={district} onChange={(e) => chooseDistrict(e.target.value)} className={inputClass} {...err('district')}>
                <option value="" disabled>
                  Select district
                </option>
                {BD_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Thana / Area" id="thana" error={fieldErrors.thana}>
              <input id="thana" name="thana" maxLength={60} placeholder="e.g. Dhanmondi" className={inputClass} {...err('thana')} />
            </Field>
          </div>
          <Field label="Full Address" id="address" error={fieldErrors.address}>
            <textarea id="address" name="address" rows={2} maxLength={300} autoComplete="street-address" placeholder="House, road, block, landmark" className={inputClass} {...err('address')} />
          </Field>
          <Field label="Delivery Note (optional)" id="delivery_note">
            <input id="delivery_note" name="delivery_note" maxLength={300} placeholder="e.g. Call before arriving" className={inputClass} />
          </Field>
        </section>

        <section className="glass flex flex-col gap-3 rounded-3xl border p-5 md:p-6" aria-labelledby="zone-heading">
          <h2 id="zone-heading" className="font-display text-lg font-bold">Shipping zone</h2>
          <div role="radiogroup" aria-labelledby="zone-heading" className="grid gap-3 sm:grid-cols-2">
            {zones.map((z) => (
              <label
                key={z.code}
                className={cn('flex cursor-pointer items-center justify-between rounded-2xl border bg-card p-4 transition', zone === z.code && 'border-primary ring-2 ring-ring/30', zoneBlocked(z.code) && 'cursor-not-allowed opacity-50')}
              >
                <span className="flex items-center gap-3">
                  <input type="radio" name="zone" value={z.code} checked={zone === z.code} disabled={zoneBlocked(z.code)} onChange={() => setZone(z.code)} className="accent-primary" />
                  <span>
                    <span className="block font-semibold">{z.label}</span>
                    <span className="text-xs text-muted-foreground">{z.eta}</span>
                  </span>
                </span>
                <span className="font-semibold">{formatBDT(z.fee)}</span>
              </label>
            ))}
          </div>
          {district !== '' && !zoneOk && (
            <p className="text-sm font-medium text-destructive">No delivery option is selected for {district}. Please contact us.</p>
          )}
        </section>

        <section className="glass flex flex-col gap-3 rounded-3xl border p-5 md:p-6" aria-labelledby="payment-heading">
          <h2 id="payment-heading" className="font-display text-lg font-bold">Payment</h2>
          <div role="radiogroup" aria-labelledby="payment-heading" className="grid gap-3 sm:grid-cols-2">
            {methods.map((m) => (
              <label
                key={m.code}
                className={cn('flex cursor-pointer items-center gap-3 rounded-2xl border bg-card p-4 transition', method === m.code && 'border-primary ring-2 ring-ring/30')}
              >
                <input type="radio" name="method" value={m.code} checked={method === m.code} onChange={() => setMethod(m.code)} className="accent-primary" />
                <span className="font-semibold">{m.label}</span>
              </label>
            ))}
          </div>

          {selectedMethod && (
            <div className="flex flex-col gap-4 rounded-2xl bg-secondary p-4">
              {selectedMethod.account_number && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {selectedMethod.label} {selectedMethod.account_type} number
                    </p>
                    <p className="font-mono text-lg font-bold tracking-wide">{selectedMethod.account_number}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(selectedMethod.account_number)
                      toast.success('Number copied')
                    }}
                    className="flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-xs font-semibold"
                  >
                    <Copy className="size-3.5" /> Copy
                  </button>
                </div>
              )}
              {selectedMethod.instructions && <p className="text-sm leading-relaxed">{selectedMethod.instructions}</p>}
              {selectedMethod.requires_trx && (
                <>
                  <p className="text-sm font-semibold">
                    Send exactly <span className="text-primary">{formatBDT(total)}</span>, then fill in:
                  </p>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label={`Your ${selectedMethod.label} number`} id="payer_number" error={fieldErrors.payer_number}>
                      <input id="payer_number" name="payer_number" type="tel" inputMode="numeric" maxLength={11} placeholder="01XXXXXXXXX" className={inputClass} {...err('payer_number')} />
                    </Field>
                    <Field label="Transaction ID (TrxID)" id="trx_id" error={fieldErrors.trx_id}>
                      <input id="trx_id" name="trx_id" maxLength={20} autoCapitalize="characters" placeholder="e.g. 9BG7XK2LQP" className={cn(inputClass, 'font-mono uppercase')} {...err('trx_id')} />
                    </Field>
                  </div>
                </>
              )}
              {selectedMethod.code === 'card' && (
                <p className="text-sm text-muted-foreground">Our team will send you a secure card payment link after you place the order.</p>
              )}
            </div>
          )}
        </section>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
        <section className="glass flex flex-col gap-4 rounded-3xl border p-5" aria-labelledby="summary-heading">
          <h2 id="summary-heading" className="font-display text-lg font-bold">Order summary</h2>
          <FreeDeliveryBar subtotal={afterDiscount} threshold={freeThreshold} />
          <ul className="flex flex-col gap-3">
            {lines.map((l) => (
              <li key={`${l.productId}:${l.size}:${l.color}`} className="flex items-center gap-3">
                <img src={l.image || '/placeholder.svg'} alt="" className="size-14 rounded-lg bg-secondary object-cover" />
                <div className="flex-1 text-sm">
                  <p className="font-semibold leading-tight">{l.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {l.size}
                    {l.color && ` · ${l.color}`} · x{l.quantity}
                  </p>
                </div>
                <span className="text-sm font-semibold">{formatBDT(l.price * l.quantity)}</span>
              </li>
            ))}
          </ul>

          {coupon ? (
            <div className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2 text-sm">
              <span className="flex items-center gap-2 font-semibold">
                <Tag className="size-4 text-primary" /> {coupon.code} ({coupon.label})
              </span>
              <button type="button" aria-label="Remove coupon" onClick={() => setCoupon(null)}>
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <label htmlFor="coupon" className="sr-only">
                Coupon code
              </label>
              <input
                id="coupon"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (e.nativeEvent.isComposing || e.keyCode === 229) return
                    e.preventDefault()
                    applyCoupon()
                  }
                }}
                placeholder="Coupon code"
                maxLength={32}
                className={cn(inputClass, 'uppercase')}
              />
              <button type="button" onClick={applyCoupon} disabled={couponLoading} className="rounded-xl border bg-card px-4 text-sm font-semibold disabled:opacity-50">
                {couponLoading ? <Loader2 className="size-4 animate-spin" /> : 'Apply'}
              </button>
            </div>
          )}

          <dl className="flex flex-col gap-2 border-t pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd>{formatBDT(subtotal)}</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>Discount</dt>
                <dd>-{formatBDT(discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Delivery ({selectedZone?.label})</dt>
              <dd>{shipping === 0 ? 'Free' : formatBDT(shipping)}</dd>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-bold">
              <dt>Total</dt>
              <dd>{formatBDT(total)}</dd>
            </div>
          </dl>

          {bagState === 'failed' && (
            <p role="alert" className="text-sm text-destructive">
              Could not check current prices.{' '}
              <button type="button" onClick={() => void checkBag()} className="font-semibold underline">Try again</button>
            </p>
          )}
          {couponStale && couponError && (
            <p role="alert" className="text-sm text-destructive">
              Could not update the coupon.{' '}
              <button type="button" onClick={() => setRetry((n) => n + 1)} className="font-semibold underline">Try again</button>
              {' '}or remove it.
            </p>
          )}

          {formError && (
            <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !zoneOk || !method || bagState !== 'ok' || couponStale}
            className="flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3.5 font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {submitting && <Loader2 className="size-4 animate-spin" />}
            Place order · {formatBDT(total)}
          </button>
          <p className="text-center text-xs text-muted-foreground">Final totals are confirmed by our server using current prices and stock.</p>
        </section>
      </aside>
    </form>
  )
}
