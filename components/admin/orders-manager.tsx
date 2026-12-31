'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { CheckCircle2, ChevronDown, ClipboardCopy, Download, Phone, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { ActionForm, Checkbox, FieldLabel, SubmitButton, adminInput, useRunAction } from '@/components/admin/action-form'
import { setPaymentVerification, updateOrder } from '@/lib/admin/actions'
import { bookSteadfast, bulkUpdateStatus } from '@/lib/admin/ops-actions'
import { formatBDT, formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ORDER_STATUSES, PAYMENT_STATUSES, PAYMENT_STATUS_LABELS, STATUS_LABELS, type Order, type OrderStatus } from '@/lib/types'

const METHOD: Record<string, string> = { bkash: 'bKash', nagad: 'Nagad', cod: 'COD', card: 'Card' }

function parcelSummary(o: Order) {
  const items = o.order_items.map((i) => `${i.product_name} (${i.size}${i.color ? `, ${i.color}` : ''}) x${i.quantity}`).join('; ')
  const collect = o.payment_method === 'cod' ? Number(o.total) : 0
  return [
    `Invoice: ${o.order_number}`,
    `Name: ${o.customer_name}`,
    `Phone: ${o.phone}`,
    `Address: ${o.address}, ${o.thana}, ${o.district}`,
    `Items: ${items}`,
    `COD Amount: ${collect}`,
    o.delivery_note ? `Note: ${o.delivery_note}` : '',
  ]
    .filter(Boolean)
    .join('\n')
}

const statusTone: Record<string, string> = {
  pending: 'bg-secondary text-secondary-foreground',
  payment_verified: 'bg-primary/15 text-primary',
  packed: 'bg-accent/30 text-foreground',
  shipped: 'bg-primary text-primary-foreground',
  delivered: 'bg-success text-primary-foreground',
  cancelled: 'bg-destructive/15 text-destructive',
}

export function OrdersManager({ orders, filters, role }: { orders: Order[]; filters: { status: string; payment: string; q: string }; role: string }) {
  const router = useRouter()
  const [openId, setOpenId] = useState<string | null>(null)
  const { run, pending } = useRunAction()
  const [selected, setSelected] = useState<string[]>([])
  const [bulk, setBulk] = useState<OrderStatus>('packed')
  const canManage = role !== 'packer'

  function applyFilter(fd: FormData) {
    const params = new URLSearchParams()
    for (const k of ['status', 'payment', 'q']) {
      const v = String(fd.get(k) ?? '')
      if (v) params.set(k, v)
    }
    router.push(`/admin?${params}`)
  }

  const exportParams = new URLSearchParams(Object.entries(filters).filter(([, v]) => v))

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          applyFilter(new FormData(e.currentTarget))
        }}
        className="flex flex-wrap items-end gap-3 rounded-2xl border bg-card p-4"
      >
        <FieldLabel label="Status" htmlFor="f-status">
          <select id="f-status" name="status" defaultValue={filters.status} className={adminInput}>
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </FieldLabel>
        <FieldLabel label="Payment" htmlFor="f-payment">
          <select id="f-payment" name="payment" defaultValue={filters.payment} className={adminInput}>
            <option value="">All payments</option>
            {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{PAYMENT_STATUS_LABELS[s]}</option>)}
          </select>
        </FieldLabel>
        <FieldLabel label="Search" htmlFor="f-q" className="min-w-40 flex-1">
          <input id="f-q" name="q" defaultValue={filters.q} placeholder="Order ID, phone, TrxID" className={adminInput} />
        </FieldLabel>
        <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Filter</button>
        {canManage && (
          <a href={`/api/admin/orders/export?${exportParams}`} className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold">
            <Download className="size-4" /> Export CSV
          </a>
        )}
      </form>

      {orders.length === 0 && <p className="rounded-2xl border bg-card p-8 text-center text-muted-foreground">No orders match these filters.</p>}

      {orders.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-3 text-sm">
          <label className="flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={selected.length === orders.length}
              onChange={(e) => setSelected(e.target.checked ? orders.map((o) => o.id) : [])}
            />
            Select all ({selected.length})
          </label>
          {selected.length > 0 && (
            <>
              <select aria-label="New status for selected orders" value={bulk} onChange={(e) => setBulk(e.target.value as OrderStatus)} className={cn(adminInput, 'w-auto')}>
                {ORDER_STATUSES.filter((s) => canManage || s === 'packed' || s === 'shipped').map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  if (!window.confirm(`Set ${selected.length} orders to ${STATUS_LABELS[bulk]}?`)) return
                  run(() => bulkUpdateStatus(selected, bulk), () => { setSelected([]); router.refresh() })
                }}
                className="rounded-lg bg-primary px-3 py-2 font-semibold text-primary-foreground disabled:opacity-50"
              >
                Apply
              </button>
              <a href={`/admin/print?ids=${selected.join(',')}`} target="_blank" className="rounded-lg border px-3 py-2 font-semibold">Invoices</a>
              <a href={`/admin/print?type=slip&ids=${selected.join(',')}`} target="_blank" className="rounded-lg border px-3 py-2 font-semibold">Packing slips</a>
            </>
          )}
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {orders.map((o) => {
          const open = openId === o.id
          return (
            <li key={o.id} className="overflow-hidden rounded-2xl border bg-card">
              <div className="flex items-center justify-between gap-3 px-4 pt-3">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={selected.includes(o.id)}
                    onChange={(e) => setSelected((ids) => (e.target.checked ? [...ids, o.id] : ids.filter((i) => i !== o.id)))}
                  />
                  Select
                </label>
                {/* Opens the phone's dialer with the number filled in. */}
                <a
                  href={`tel:${o.phone.replace(/[^\d+]/g, '')}`}
                  aria-label={`Call ${o.customer_name} on ${o.phone}`}
                  className="flex items-center gap-1.5 rounded-full bg-success px-4 py-2 text-sm font-semibold text-primary-foreground"
                >
                  <Phone className="size-4" aria-hidden /> Call
                </a>
              </div>
              <button
                type="button"
                onClick={() => setOpenId(open ? null : o.id)}
                aria-expanded={open}
                className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 p-4 text-left"
              >
                <span className="font-mono text-sm font-bold">{o.order_number}</span>
                <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', statusTone[o.status])}>{STATUS_LABELS[o.status]}</span>
                <span className="text-xs text-muted-foreground">
                  {METHOD[o.payment_method]} · {PAYMENT_STATUS_LABELS[o.payment_status]}
                </span>
                <span className="text-sm">{o.customer_name} · {o.phone}</span>
                <span className="ml-auto text-sm font-bold">{formatBDT(o.total)}</span>
                <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
              </button>

              {open && (
                <div className="grid gap-5 border-t p-4 lg:grid-cols-2">
                  <div className="flex flex-col gap-3 text-sm">
                    <p className="text-xs text-muted-foreground">Placed {formatDate(o.created_at)} · {o.shipping_zone.replace('_', ' ')}</p>
                    <p>{o.address}, {o.thana}, {o.district}</p>
                    {o.delivery_note && <p className="italic text-muted-foreground">Note: {o.delivery_note}</p>}
                    <ul className="flex flex-col gap-1 rounded-xl bg-secondary p-3">
                      {o.order_items.map((i) => (
                        <li key={i.id} className="flex justify-between gap-2">
                          <span>{i.product_name} ({i.size}{i.color && `, ${i.color}`}) x{i.quantity}</span>
                          <span>{formatBDT(i.line_total)}</span>
                        </li>
                      ))}
                      <li className="mt-1 flex justify-between border-t pt-1 text-xs text-muted-foreground">
                        <span>Sub {formatBDT(o.subtotal)} · Disc {formatBDT(o.discount)}{o.coupon_code && ` (${o.coupon_code})`} · Ship {formatBDT(o.shipping_fee)}</span>
                        <strong className="text-foreground">{formatBDT(o.total)}</strong>
                      </li>
                    </ul>

                    {(o.trx_id || o.payment_method === 'card') && (
                      <div className="flex flex-col gap-2 rounded-xl border p-3">
                        <p>
                          <span className="text-muted-foreground">{o.trx_id ? `${METHOD[o.payment_method]} TrxID:` : 'Card payment (link)'}</span>{' '}
                          <span className="font-mono font-bold">{o.trx_id}</span>
                          {o.payer_number && <span className="text-muted-foreground"> from {o.payer_number}</span>}
                        </p>
                        <div className={cn('flex gap-2', !canManage && 'hidden')}>
                          <button
                            type="button"
                            disabled={pending || o.payment_status === 'verified' || o.status === 'cancelled'}
                            onClick={() => run(() => setPaymentVerification(o.id, 'verified'), () => router.refresh())}
                            className="flex items-center gap-1.5 rounded-lg bg-success px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                          >
                            <CheckCircle2 className="size-4" /> Verify
                          </button>
                          <button
                            type="button"
                            disabled={pending || o.payment_status === 'rejected' || ['shipped', 'delivered', 'cancelled'].includes(o.status)}
                            onClick={() => run(() => setPaymentVerification(o.id, 'rejected'), () => router.refresh())}
                            className="flex items-center gap-1.5 rounded-lg border border-destructive px-3 py-1.5 text-xs font-semibold text-destructive disabled:opacity-50"
                          >
                            <XCircle className="size-4" /> Reject
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(parcelSummary(o))
                        toast.success('Parcel summary copied for courier entry')
                      }}
                      className="flex w-fit items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                    >
                      <ClipboardCopy className="size-4" /> Copy parcel summary
                    </button>
                    <div className="flex flex-wrap gap-2 text-xs font-semibold">
                      <a href={`/admin/print?ids=${o.id}`} target="_blank" className="rounded-lg border px-3 py-1.5">Invoice</a>
                      <a href={`/admin/print?type=slip&ids=${o.id}`} target="_blank" className="rounded-lg border px-3 py-1.5">Packing slip</a>
                      {!o.courier_tracking_id && ['pending', 'payment_verified', 'packed'].includes(o.status) && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => {
                            if (window.confirm(`Book ${o.order_number} with Steadfast?`)) run(() => bookSteadfast(o.id), () => router.refresh())
                          }}
                          className="rounded-lg border border-primary px-3 py-1.5 text-primary disabled:opacity-50"
                        >
                          Book Steadfast
                        </button>
                      )}
                    </div>
                  </div>

                  <ActionForm key={`${o.status}-${o.payment_status}-${o.courier_tracking_id}`} action={updateOrder} onSuccess={() => router.refresh()} className="flex flex-col gap-3">
                    <input type="hidden" name="id" value={o.id} />
                    <FieldLabel label="Order status" htmlFor={`st-${o.id}`}>
                      <select id={`st-${o.id}`} name="status" defaultValue={o.status} className={adminInput}>
                        {ORDER_STATUSES.filter((s) => s !== 'cancelled' || o.status !== 'delivered').map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}{s === 'cancelled' ? ' (restocks items)' : ''}</option>)}
                      </select>
                    </FieldLabel>
                    <div className="grid grid-cols-2 gap-3">
                      <FieldLabel label="Courier" htmlFor={`cn-${o.id}`}>
                        <input id={`cn-${o.id}`} name="courier_name" defaultValue={o.courier_name} placeholder="Steadfast / Pathao / RedX" className={adminInput} />
                      </FieldLabel>
                      <FieldLabel label="Tracking ID" htmlFor={`ct-${o.id}`}>
                        <input id={`ct-${o.id}`} name="courier_tracking_id" defaultValue={o.courier_tracking_id} className={cn(adminInput, 'font-mono')} />
                      </FieldLabel>
                    </div>
                    <FieldLabel label="Customer-visible tracking note" htmlFor={`tn-${o.id}`}>
                      <input id={`tn-${o.id}`} name="tracking_note" defaultValue={o.tracking_note} placeholder="Handed to courier, expected Thursday" className={adminInput} />
                    </FieldLabel>
                    <FieldLabel label="Internal note" htmlFor={`an-${o.id}`}>
                      <textarea id={`an-${o.id}`} name="admin_note" rows={2} defaultValue={o.admin_note} className={adminInput} />
                    </FieldLabel>
                    <SubmitButton className="self-start">Save order</SubmitButton>
                  </ActionForm>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export { Checkbox }
