import Link from 'next/link'
import { OrdersManager } from '@/components/admin/orders-manager'
import { requireAdmin } from '@/lib/auth'
import { formatBDT } from '@/lib/format'
import { ORDER_STATUSES, PAYMENT_STATUSES, type Order } from '@/lib/types'

const TABS = [
  { status: '', label: 'All' },
  { status: 'pending', label: 'New' },
  { status: 'payment_verified', label: 'Payment verified' },
  { status: 'packed', label: 'Packed' },
  { status: 'shipped', label: 'Out for delivery' },
  { status: 'delivered', label: 'Delivered' },
  { status: 'cancelled', label: 'Cancelled' },
] as const

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; payment?: string; q?: string; page?: string }> }) {
  const { supabase, role } = await requireAdmin(['admin', 'manager', 'packer'])
  const { status, payment, q, page: pageParam } = await searchParams
  const page = Math.max(1, Math.floor(Number(pageParam)) || 1)
  const PER_PAGE = 50

  let query = supabase.from('orders').select('*, order_items(*)', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * PER_PAGE, page * PER_PAGE - 1)
  if (status && (ORDER_STATUSES as readonly string[]).includes(status)) query = query.eq('status', status)
  if (payment && (PAYMENT_STATUSES as readonly string[]).includes(payment)) query = query.eq('payment_status', payment)
  const search = q?.trim().slice(0, 40)
  if (search) {
    const safe = search.replace(/[^A-Za-z0-9-]/g, '')
    if (safe) query = query.or(`order_number.ilike.%${safe}%,phone.ilike.%${safe}%,trx_id.ilike.%${safe}%`)
  }

  // Count per tab in the database, so the numbers stay right beyond the row limit.
  const counts = await Promise.all(
    TABS.map(async (t) => {
      let c = supabase.from('orders').select('id', { count: 'exact', head: true })
      if (t.status) c = c.eq('status', t.status)
      return (await c).count ?? 0
    }),
  )

  const [{ data, error, count }, { data: summary }, { data: low }] = await Promise.all([
    query,
    supabase.rpc('order_summary'),
    supabase.from('product_variants').select('id, size, stock, products!inner(name, is_active)').eq('products.is_active', true).lte('stock', 5).order('stock').limit(20),
  ])
  const orders = (data ?? []) as Order[]
  const stats = summary as { pending_trx: number; to_ship: number; revenue: number | null } | null
  const lowStock = (low ?? []) as unknown as { id: string; size: string; stock: number; products: { name: string } }[]
  const pages = Math.max(1, Math.ceil((count ?? 0) / PER_PAGE))
  const pageHref = (n: number) => {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (payment) params.set('payment', payment)
    if (search) params.set('q', search)
    params.set('page', String(n))
    return `/admin?${params}`
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold">Orders &amp; Operations</h1>
        <p className="text-sm text-muted-foreground">Verify payments, pack, ship, and hand off to your courier.</p>
      </header>
      <nav aria-label="Order sections" className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t, i) => {
          const active = (status ?? '') === t.status
          return (
            <Link
              key={t.label}
              href={t.status ? `/admin?status=${t.status}` : '/admin'}
              aria-current={active ? 'page' : undefined}
              className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold ${active ? 'bg-primary text-primary-foreground' : 'bg-card'}`}
            >
              {t.label} ({counts[i]})
            </Link>
          )
        })}
      </nav>
      <dl className="grid grid-cols-3 gap-3">
        {[
          { label: 'TrxID to verify', value: stats?.pending_trx ?? '-' },
          { label: 'Ready to ship', value: stats?.to_ship ?? '-' },
          { label: 'Delivered revenue', value: stats?.revenue == null ? '-' : formatBDT(stats.revenue) },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border bg-card p-4">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="mt-1 text-xl font-bold">{s.value}</dd>
          </div>
        ))}
      </dl>
      {lowStock.length > 0 && (
        <details className="rounded-2xl border border-destructive bg-card p-4 text-sm">
          <summary className="cursor-pointer font-semibold text-destructive">Low stock: {lowStock.length}{lowStock.length === 20 && '+'} sizes have 5 or fewer</summary>
          <ul className="mt-2">
            {lowStock.map((v) => <li key={v.id}>{v.products.name} ({v.size}): {v.stock}</li>)}
          </ul>
        </details>
      )}
      {error && <p className="text-sm text-destructive">Could not load orders: {error.message}</p>}
      <OrdersManager key={`${status}|${payment}|${search}|${page}`} role={role} orders={orders} filters={{ status: status ?? '', payment: payment ?? '', q: search ?? '' }} />
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-4 text-sm font-semibold">
          {page > 1 && <Link href={pageHref(page - 1)}>← Newer</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={pageHref(page + 1)}>Older →</Link>}
        </nav>
      )}
    </div>
  )
}
