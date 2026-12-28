'use client'

import { useState } from 'react'
import { Check, Loader2, Truck, XCircle } from 'lucide-react'
import { formatBDT, formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PAYMENT_STATUS_LABELS, STATUS_LABELS, type OrderStatus, type PaymentStatus } from '@/lib/types'

interface TrackResult {
  order_number: string
  status: OrderStatus
  payment_status: PaymentStatus
  payment_method: string
  total: number
  courier_name: string
  courier_tracking_id: string
  tracking_note: string
  created_at: string
  updated_at: string
  items: { name: string; size: string; quantity: number }[]
}

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'pending', label: 'Pending' },
  { key: 'payment_verified', label: 'Payment / TrxID Verified' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
]

const input = 'w-full rounded-xl border bg-card px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30'

export function TrackOrderForm({ initialOrder }: { initialOrder: string }) {
  const [result, setResult] = useState<TrackResult | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber: fd.get('orderNumber'), phone: fd.get('phone') }),
      })
      const data = await res.json()
      if (!res.ok) {
        setResult(null)
        setError(data.error)
      } else setResult(data)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const currentIndex = result ? STEPS.findIndex((s) => s.key === result.status) : -1

  return (
    <div className="mt-8 flex flex-col gap-6">
      <form onSubmit={onSubmit} className="glass flex flex-col gap-4 rounded-3xl border p-5 md:p-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="orderNumber" className="text-sm font-semibold">Order ID</label>
            <input id="orderNumber" name="orderNumber" required defaultValue={initialOrder} placeholder="SK261228-A1B2C3" className={cn(input, 'font-mono uppercase')} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="phone" className="text-sm font-semibold">Phone</label>
            <input id="phone" name="phone" type="tel" inputMode="numeric" required maxLength={11} placeholder="01XXXXXXXXX" className={input} />
          </div>
        </div>
        <button type="submit" disabled={loading} className="flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-60">
          {loading && <Loader2 className="size-4 animate-spin" />} Track order
        </button>
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      </form>

      {result && (
        <section aria-live="polite" className="glass flex flex-col gap-6 rounded-3xl border p-5 md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-mono text-lg font-bold">{result.order_number}</p>
              <p className="text-sm text-muted-foreground">Placed {formatDate(result.created_at)}</p>
            </div>
            <div className="text-right text-sm">
              <p className="font-bold">{formatBDT(result.total)}</p>
              <p className="text-muted-foreground">Payment: {PAYMENT_STATUS_LABELS[result.payment_status]}</p>
            </div>
          </div>

          {result.status === 'cancelled' ? (
            <p className="flex items-center gap-2 rounded-xl bg-destructive/10 px-3 py-2 font-semibold text-destructive">
              <XCircle className="size-5" /> This order was cancelled. Contact support if this is unexpected.
            </p>
          ) : (
            <ol className="flex flex-col gap-0">
              {STEPS.map((s, i) => {
                const done = i <= currentIndex
                return (
                  <li key={s.key} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className={cn('flex size-7 items-center justify-center rounded-full border-2', done ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>
                        {done ? <Check className="size-4" /> : <span className="text-xs">{i + 1}</span>}
                      </span>
                      {i < STEPS.length - 1 && <span className={cn('h-8 w-0.5', i < currentIndex ? 'bg-primary' : 'bg-border')} />}
                    </div>
                    <p className={cn('pt-0.5 text-sm', done ? 'font-semibold' : 'text-muted-foreground')}>
                      {s.label}
                      {i === currentIndex && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">Current</span>}
                    </p>
                  </li>
                )
              })}
            </ol>
          )}

          {(result.courier_tracking_id || result.tracking_note) && (
            <div className="flex gap-3 rounded-2xl bg-secondary p-4 text-sm">
              <Truck className="size-5 shrink-0 text-primary" aria-hidden />
              <div className="flex flex-col gap-1">
                {result.courier_tracking_id && (
                  <p>
                    <span className="font-semibold">{result.courier_name || 'Courier'} tracking:</span>{' '}
                    <span className="font-mono">{result.courier_tracking_id}</span>
                  </p>
                )}
                {result.tracking_note && <p className="leading-relaxed">{result.tracking_note}</p>}
              </div>
            </div>
          )}

          <ul className="flex flex-col gap-1 border-t pt-4 text-sm">
            {result.items.map((it, i) => (
              <li key={i} className="flex justify-between">
                <span>{it.name} ({it.size})</span>
                <span className="text-muted-foreground">x{it.quantity}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
