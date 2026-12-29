import Link from 'next/link'
import { ActionButton } from '@/components/admin/action-button'
import { adminInput } from '@/components/admin/action-form'
import { PageHeader, card } from '@/components/admin/ui'
import { blockPhone } from '@/lib/admin/ops-actions'
import { requirePage } from '@/lib/auth'
import { formatBDT, formatDate } from '@/lib/format'

type Customer = { phone: string; name: string; district: string; orders: number; delivered: number; cancelled: number; spent: number; last_order: string; blocked: boolean }

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { supabase } = await requirePage(['admin', 'manager'])
  const q = ((await searchParams).q ?? '').replace(/[%_\\]/g, '').trim().slice(0, 40)
  const { data, error } = await supabase.rpc('customer_list', { p_search: q })
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Customers" hint="Order history per phone number. Blocking stops Cash on Delivery for that number." />
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Name or phone" aria-label="Search customers" className={adminInput} />
        <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Search</button>
      </form>
      {error && <p className="text-sm text-destructive">Could not load: {error.message}</p>}
      {((data ?? []) as Customer[]).map((c) => (
        <div key={c.phone} className={`${card} flex flex-col gap-2 text-sm`}>
          <p><strong>{c.name}</strong> · {c.phone} · {c.district}{c.blocked && <span className="text-destructive"> · COD blocked</span>}</p>
          <p className="text-muted-foreground">
            {c.orders} orders · {c.delivered} delivered · {c.cancelled} cancelled · {formatBDT(c.spent)} delivered value · last {formatDate(c.last_order)}
          </p>
          <div className="flex gap-2">
            <Link href={`/admin?q=${c.phone}`} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">View orders</Link>
            <ActionButton danger={!c.blocked} action={blockPhone.bind(null, c.phone, !c.blocked)}>{c.blocked ? 'Unblock' : 'Block COD'}</ActionButton>
          </div>
        </div>
      ))}
    </div>
  )
}
