import { RiderQr } from '@/components/admin/rider-qr'
import { PrintButton } from '@/components/store/print-button'
import { requirePage } from '@/lib/auth'
import { getStoreSettings } from '@/lib/data'
import { formatBDT, formatDate } from '@/lib/format'
import { riderWhatsAppUrl } from '@/lib/rider-message'
import type { Order } from '@/lib/types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** What the rider must do about money. Printed on both the invoice and the packing slip. */
function paymentLine(o: Order) {
  if (o.payment_method === 'cod') return `COLLECT CASH: ${formatBDT(o.total)} (COD)`
  const method = { bkash: 'bKash', nagad: 'Nagad', card: 'Card' }[o.payment_method]
  if (o.payment_status === 'verified') return `PAID by ${method}. Collect nothing.`
  if (o.payment_status === 'refunded') return `REFUNDED (${method}). Do not deliver.`
  return `PAYMENT NOT VERIFIED (${method}, ${formatBDT(o.total)}). Do not deliver.`
}

export default async function PrintPage({ searchParams }: { searchParams: Promise<{ ids?: string; type?: string }> }) {
  const { supabase } = await requirePage(['admin', 'manager', 'packer'])
  const { ids = '', type } = await searchParams
  const list = ids.split(',').filter((i) => UUID.test(i)).slice(0, 100)
  const [{ data }, settings] = await Promise.all([supabase.from('orders').select('*, order_items(*)').in('id', list), getStoreSettings()])
  const slip = type === 'slip'
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="no-print">
        <PrintButton />
      </div>
      {((data ?? []) as Order[]).map((o) => {
        const riderUrl = riderWhatsAppUrl(o.phone, o.customer_name, o.order_number, settings.store_name)
        return (
          <article key={o.id} className="break-inside-avoid rounded-xl border bg-card p-5 text-sm">
            <header className="flex justify-between gap-3 border-b pb-2">
              <div>
                <p className="text-lg font-bold">{settings.store_name}</p>
                <p>{settings.support_phone}</p>
              </div>
              <div className="text-right">
                <p>{slip ? 'Packing slip' : 'Invoice'}</p>
                <p className="font-mono font-bold">{o.order_number}</p>
                <p>{formatDate(o.created_at)}</p>
              </div>
            </header>
            <p className="py-2">
              <strong>{o.customer_name}</strong>, {o.phone}
              <br />
              {o.address}, {o.thana}, {o.district}
              {o.delivery_note && <><br />Note: {o.delivery_note}</>}
            </p>
            <ul className="border-y py-2">
              {o.order_items.map((i) => (
                <li key={i.id} className="flex justify-between gap-2">
                  <span>{slip && '☐ '}{i.product_name} ({i.size}{i.color && `, ${i.color}`}) x{i.quantity}</span>
                  {!slip && <span>{formatBDT(i.line_total)}</span>}
                </li>
              ))}
            </ul>
            {!slip && (
              <p className="pt-2 text-right">
                Subtotal {formatBDT(o.subtotal)} · Discount {formatBDT(o.discount)} · Delivery {formatBDT(o.shipping_fee)}
                <br />
                <strong>Total {formatBDT(o.total)}</strong>
              </p>
            )}
            <p className="pt-2 text-right text-base font-bold">{paymentLine(o)}</p>
            {riderUrl && <RiderQr url={riderUrl} />}
          </article>
        )
      })}
      {!data?.length && <p>No orders selected.</p>}
    </div>
  )
}
