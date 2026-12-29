import { PageHeader, card } from '@/components/admin/ui'
import { requirePage } from '@/lib/auth'
import { formatBDT } from '@/lib/format'

type Report = {
  periods: { label: string; orders: number; sales: number; cancelled: number }[]
  daily: { day: string; orders: number; sales: number }[]
  best: { name: string; qty: number; sales: number }[]
}

export default async function ReportsPage() {
  const { supabase } = await requirePage(['admin', 'manager'])
  const { data, error } = await supabase.rpc('sales_report')
  if (error) return <p className="text-sm text-destructive">Could not load report: {error.message}</p>
  const r = data as Report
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
