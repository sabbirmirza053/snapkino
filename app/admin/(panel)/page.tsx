import { OrdersManager } from '@/components/admin/orders-manager'
import { requireAdmin } from '@/lib/auth'
import { formatBDT } from '@/lib/format'
import { ORDER_STATUSES, PAYMENT_STATUSES, type Order } from '@/lib/types'

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; payment?: string; q?: string }> }) {
  const { supabase } = await requireAdmin()
  const { status, payment, q } = await searchParams

  let query = supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(200)
  if (status && (ORDER_STATUSES as readonly string[]).includes(status)) query = query.eq('status', status)
  if (payment && (PAYMENT_STATUSES as readonly string[]).includes(payment)) query = query.eq('payment_status', payment)
  const search = q?.trim().slice(0, 40)
  if (search) {
    const safe = search.replace(/[^A-Za-z0-9-]/g, '')
    if (safe) query = query.or(`order_number.ilike.%${safe}%,phone.ilike.%${safe}%,trx_id.ilike.%${safe}%`)
  }

  const [{ data, error }, { data: stats }] = await Promise.all([
    query,
    supabase.from('orders').select('status, payment_status, total').neq('status', 'cancelled'),
  ])
  const orders = (data ?? []) as Order[]
  const all = stats ?? []
  const pendingTrx = all.filter((o) => o.payment_status === 'pending_verification').length
  const toShip = all.filter((o) => o.status === 'payment_verified' || o.status === 'packed').length
  const revenue = all.filter((o) => o.status === 'delivered').reduce((sum, o) => sum + Number(o.total), 0)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold">Orders &amp; Operations</h1>
        <p className="text-sm text-muted-foreground">Verify payments, pack, ship, and hand off to your courier.</p>
      </header>
      <dl className="grid grid-cols-3 gap-3">
        {[
          { label: 'TrxID to verify', value: pendingTrx },
          { label: 'Ready to ship', value: toShip },
          { label: 'Delivered revenue', value: formatBDT(revenue) },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border bg-card p-4">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="mt-1 text-xl font-bold">{s.value}</dd>
          </div>
        ))}
      </dl>
      {error && <p className="text-sm text-destructive">Could not load orders: {error.message}</p>}
      <OrdersManager orders={orders} filters={{ status: status ?? '', payment: payment ?? '', q: search ?? '' }} />
    </div>
  )
}
