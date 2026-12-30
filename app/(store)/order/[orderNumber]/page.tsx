import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CheckCircle2 } from 'lucide-react'
import { InvoiceReceipt } from '@/components/store/invoice-receipt'
import { PrintButton } from '@/components/store/print-button'
import { createServiceClient } from '@/lib/supabase/service'
import { getStoreSettings } from '@/lib/data'
import { formatBDT, formatDate } from '@/lib/format'
import { PAYMENT_STATUS_LABELS, STATUS_LABELS, type Order } from '@/lib/types'

export const metadata: Metadata = { title: 'Order receipt', robots: { index: false } }
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function ReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>
  searchParams: Promise<{ t?: string }>
}) {
  const { orderNumber } = await params
  const { t } = await searchParams
  if (!t || !UUID.test(t) || !/^SK\d{6}-[A-F0-9]{6}$/.test(orderNumber)) notFound()

  const supabase = createServiceClient()
  const [{ data }, settings] = await Promise.all([
    supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('order_number', orderNumber)
      .eq('access_token', t)
      .maybeSingle(),
    getStoreSettings(),
  ])
  if (!data) notFound()
  const order = data as Order

  const methodLabel = { bkash: 'bKash', nagad: 'Nagad', cod: 'Cash on Delivery', card: 'Card' }[order.payment_method]

  // Only the fields the picture needs are sent to the browser.
  const { order_number, created_at, customer_name, phone, address, thana, district, delivery_note, payment_method, payment_status, trx_id, subtotal, discount, coupon_code, shipping_fee, total, order_items } = order
  const receiptOrder = { order_number, created_at, customer_name, phone, address, thana, district, delivery_note, payment_method, payment_status, trx_id, subtotal, discount, coupon_code, shipping_fee, total, order_items }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="no-print mb-6 flex flex-col items-center gap-2 text-center">
        <CheckCircle2 className="size-12 text-success" aria-hidden />
        <h1 className="font-display text-3xl font-bold">Thank you, {order.customer_name.split(' ')[0]}!</h1>
        <p className="text-muted-foreground">
          {order.payment_status === 'pending_verification'
            ? 'We are verifying your TrxID. You will get a confirmation call shortly.'
            : 'Your order is placed. We will call you to confirm.'}
        </p>
      </div>

      <InvoiceReceipt order={receiptOrder} storeName={settings.store_name} phone={settings.support_phone} email={settings.support_email} methodLabel={methodLabel} />

      {/* Text version: used for printing and screen readers. */}
      <article className="sr-only rounded-3xl border bg-card p-6 text-card-foreground print:not-sr-only md:p-8" aria-label="Invoice">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
          <div>
            <p className="font-display text-2xl font-bold">{settings.store_name}</p>
            <p className="text-sm text-muted-foreground">{settings.support_phone}</p>
            <p className="text-sm text-muted-foreground">{settings.support_email}</p>
          </div>
          <div className="text-right text-sm">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Invoice / Order ID</p>
            <p className="font-mono text-lg font-bold">{order.order_number}</p>
            <p className="text-muted-foreground">{formatDate(order.created_at)}</p>
          </div>
        </header>

        <section className="grid gap-4 border-b py-5 text-sm md:grid-cols-2">
          <div>
            <p className="mb-1 font-semibold">Deliver to</p>
            <p>{order.customer_name}</p>
            <p>{order.phone}</p>
            <p>{order.address}</p>
            <p>
              {order.thana}, {order.district}
            </p>
            {order.delivery_note && <p className="mt-1 italic text-muted-foreground">Note: {order.delivery_note}</p>}
          </div>
          <div className="md:text-right">
            <p className="mb-1 font-semibold">Payment</p>
            <p>{methodLabel}</p>
            {order.trx_id && <p className="font-mono">TrxID: {order.trx_id}</p>}
            <p>Status: {PAYMENT_STATUS_LABELS[order.payment_status]}</p>
            <p>Order: {STATUS_LABELS[order.status]}</p>
          </div>
        </section>

        <table className="w-full text-sm">
          <caption className="sr-only">Order items</caption>
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-2 font-medium">Item</th>
              <th className="py-2 text-center font-medium">Qty</th>
              <th className="py-2 text-right font-medium">Price</th>
              <th className="py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {order.order_items.map((i) => (
              <tr key={i.id} className="border-b">
                <td className="py-2">
                  {i.product_name}
                  <span className="block text-xs text-muted-foreground">
                    Size {i.size}
                    {i.color && ` · ${i.color}`}
                  </span>
                </td>
                <td className="py-2 text-center">{i.quantity}</td>
                <td className="py-2 text-right">{formatBDT(i.unit_price)}</td>
                <td className="py-2 text-right">{formatBDT(i.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ml-auto mt-4 flex max-w-xs flex-col gap-1.5 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatBDT(order.subtotal)}</dd>
          </div>
          {Number(order.discount) > 0 && (
            <div className="flex justify-between">
              <dt>Discount {order.coupon_code && `(${order.coupon_code})`}</dt>
              <dd>-{formatBDT(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt>Delivery</dt>
            <dd>{Number(order.shipping_fee) === 0 ? 'Free' : formatBDT(order.shipping_fee)}</dd>
          </div>
          <div className="flex justify-between border-t pt-2 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatBDT(order.total)}</dd>
          </div>
          {order.payment_method === 'cod' && <p className="pt-1 text-xs text-muted-foreground">Pay {formatBDT(order.total)} in cash to the rider.</p>}
        </dl>
      </article>

      <div className="no-print mt-6 flex flex-wrap justify-center gap-3">
        <PrintButton />
        <Link href={`/track-order?order=${order.order_number}`} className="rounded-full border bg-card px-5 py-2.5 text-sm font-semibold">
          Track this order
        </Link>
        <Link href="/" className="rounded-full border bg-card px-5 py-2.5 text-sm font-semibold">
          Continue shopping
        </Link>
      </div>
      <p className="no-print mt-4 text-center text-xs text-muted-foreground">Bookmark this page: the link is private to you.</p>
    </div>
  )
}
