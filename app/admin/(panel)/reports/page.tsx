import { PageHeader, card } from '@/components/admin/ui'
import { requirePage } from '@/lib/auth'
import { formatBDT } from '@/lib/format'

type Report = {
  periods: { label: string; orders: number; sales: number; cancelled: number }[]
  daily: { day: string; orders: number; sales: number }[]
  best: { name: string; qty: number; sales: number }[]
}

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date())
const isDay = (d?: string): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d)

type RangeOrder = {
  total: number
  status: string
  created_at: string
  order_items: { product_name: string; quantity: number; line_total: number }[]
}

type Db = Awaited<ReturnType<typeof requirePage>>['supabase']

// Orders placed from `from` to `to` (Bangladesh dates, both included).
async function loadOrders(supabase: Db, from: string, to: string) {
  const rows: RangeOrder[] = []
  let error = ''
  while (from) {
    // Supabase returns a limited number of rows per request, so read in pages.
    const page = await supabase
      .from('orders')
      .select('total, status, created_at, order_items(product_name, quantity, line_total)')
      .gte('created_at', `${from}T00:00:00+06:00`)
      .lte('created_at', `${to}T23:59:59.999999+06:00`)
      .order('created_at')
      .order('id')
      .range(rows.length, rows.length + 999)
    if (page.error) error = page.error.message
    if (!page.data?.length) break
    rows.push(...(page.data as RangeOrder[]))
  }
  return { rows, error }
}

const dayOf = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date(iso))

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { supabase } = await requirePage(['admin', 'manager'])
  const { data, error } = await supabase.rpc('sales_report')
  if (error) return <p className="text-sm text-destructive">Could not load report: {error.message}</p>
  const r = data as Report

  // Custom date range (Bangladesh time). One date only = that single day.
  const q = await searchParams
  let from = isDay(q.from) ? q.from : isDay(q.to) ? q.to : ''
  let to = isDay(q.to) ? q.to : from
  if (from > to) [from, to] = [to, from]

  const main = await loadOrders(supabase, from, to)
  const rows = main.rows
  const rangeError = main.error
  const sold = rows.filter((o) => o.status !== 'cancelled')
  const total = sold.reduce((sum, o) => sum + Number(o.total), 0)
  const items = new Map<string, { qty: number; sales: number }>()
  for (const i of sold.flatMap((o) => o.order_items)) {
    const x = items.get(i.product_name) ?? { qty: 0, sales: 0 }
    items.set(i.product_name, { qty: x.qty + i.quantity, sales: x.sales + Number(i.line_total) })
  }
  const now = today()
  const daysAgo = (n: number) => new Date(Date.parse(now) - n * 86400000).toISOString().slice(0, 10)
  const byDay = new Map<string, { orders: number; sales: number }>()
  for (const o of sold) {
    const day = dayOf(o.created_at)
    const x = byDay.get(day) ?? { orders: 0, sales: 0 }
    byDay.set(day, { orders: x.orders + 1, sales: x.sales + Number(o.total) })
  }
  const quick = [
    { label: 'Yesterday', from: daysAgo(1), to: daysAgo(1) },
    { label: 'Last 15 days', from: daysAgo(14), to: now },
    { label: 'Last 30 days', from: daysAgo(29), to: now },
  ]
  const max = Math.max(1, ...r.daily.map((d) => Number(d.sales)))
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Sales report" hint="Order value by order date, cancelled orders excluded. Includes orders not yet delivered." />
      <div className="grid gap-3 md:grid-cols-3">
        {r.periods.map((p) => (
          <div key={p.label} className={card}>
            <p className="text-xs text-muted-foreground">{p.label}</p>
            <p className="text-xl font-bold">{formatBDT(p.sales)}</p>
            <p className="text-xs text-muted-foreground">{p.orders} orders · {p.cancelled} cancelled</p>
          </div>
        ))}
      </div>
      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="font-semibold">Sales by date</h2>
        <form key={`${from}_${to}`} className="flex flex-wrap items-end gap-2 text-sm">
          <label className="flex flex-col gap-1">
            From
            <input type="date" name="from" defaultValue={from} max={now} required className="rounded-lg border bg-background px-3 py-2" />
          </label>
          <label className="flex flex-col gap-1">
            To (optional)
            <input type="date" name="to" defaultValue={to} max={now} className="rounded-lg border bg-background px-3 py-2" />
          </label>
          <button type="submit" className="rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground">Show</button>
        </form>
        <div className="flex flex-wrap gap-2 text-xs">
          {quick.map((x) => (
            <a key={x.label} href={`/admin/reports?from=${x.from}&to=${x.to}`} className="rounded-full border px-3 py-1">{x.label}</a>
          ))}
        </div>
        {rangeError && <p className="text-sm text-destructive">Could not load: {rangeError}</p>}
        {from && !rangeError && (
          <div className="border-t pt-3">
            <p className="text-xs text-muted-foreground">{from === to ? from : `${from} to ${to}`}</p>
            <p className="text-2xl font-bold">{formatBDT(total)}</p>
            <p className="text-xs text-muted-foreground">{sold.length} orders · {rows.length - sold.length} cancelled</p>
            {from !== to && (
              <ul className="mt-2 flex flex-col gap-1 border-b pb-2 text-sm">
                {[...byDay].reverse().map(([day, x]) => (
                  <li key={day} className="flex justify-between gap-2">
                    <span>{day}</span>
                    <span>{x.orders} orders · {formatBDT(x.sales)}</span>
                  </li>
                ))}
              </ul>
            )}
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {[...items].sort((a, b) => b[1].qty - a[1].qty).map(([name, x]) => (
                <li key={name} className="flex justify-between gap-2">
                  <span>{name}</span>
                  <span>{x.qty} pcs · {formatBDT(x.sales)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
      <section className={card}>
        <h2 className="mb-2 font-semibold">Best sellers (30 days)</h2>
        {r.best.length === 0 && <p className="text-sm text-muted-foreground">No sales yet.</p>}
        <ol className="flex flex-col gap-1 text-sm">
          {r.best.map((b, i) => (
            <li key={b.name} className="flex justify-between gap-2">
              <span>{i + 1}. {b.name}</span>
              <span>{b.qty} pcs · {formatBDT(b.sales)}</span>
            </li>
          ))}
        </ol>
      </section>
      <section className={card}>
        <h2 className="mb-2 font-semibold">Last 14 days</h2>
        <ul className="flex flex-col gap-1 text-xs">
          {r.daily.map((d) => (
            <li key={d.day} className="flex items-center gap-2">
              <span className="w-20 shrink-0">{d.day.slice(5)}</span>
              <span className="h-3 flex-1">
                <span className="block h-3 rounded bg-primary" style={{ width: `${(Number(d.sales) / max) * 100}%` }} />
              </span>
              <span className="w-28 shrink-0 text-right">{formatBDT(d.sales)} ({d.orders})</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
