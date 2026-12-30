'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { FieldLabel, adminInput } from '@/components/admin/action-form'
import { deleteOldOrders, deleteSelectedOrders, listOldOrders } from '@/lib/admin/cleanup-actions'

const button = 'w-fit rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50'

type Order = { id: string; order_number: string; customer_name: string; total: number; status: string; created_at: string }

export function OrderCleanup() {
  const router = useRouter()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [found, setFound] = useState<{ orders: Order[]; total: number } | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [pending, start] = useTransition()

  function reset() {
    setFound(null)
    setPicked(new Set())
  }

  function search() {
    start(async () => {
      const res = await listOldOrders(from, to)
      if (!res.ok) return void toast.error(res.error)
      setFound(res)
      setPicked(new Set())
    })
  }

  function remove(all: boolean) {
    const n = all ? found!.total : picked.size
    if (!window.confirm(`${n} order(s) will be permanently deleted. Have you downloaded them first? Are you sure?`)) return
    start(async () => {
      const res = all ? await deleteOldOrders(from, to) : await deleteSelectedOrders([...picked])
      if (res.ok) toast.success(`${res.count} order(s) deleted.`)
      else toast.error(res.error)
      reset()
      router.refresh()
    })
  }

  function toggle(id: string) {
    const next = new Set(picked)
    if (!next.delete(id)) next.add(id)
    setPicked(next)
  }

  return (
    <div className="mt-3 flex flex-col gap-2 border-t pt-3 text-sm">
      <p className="font-semibold">Order history: download and delete</p>
      <div className="grid grid-cols-2 gap-2">
        <FieldLabel label="From" htmlFor="cleanup_from">
          <input id="cleanup_from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); reset() }} disabled={pending} className={adminInput} />
        </FieldLabel>
        <FieldLabel label="To" htmlFor="cleanup_to">
          <input id="cleanup_to" type="date" value={to} onChange={(e) => { setTo(e.target.value); reset() }} disabled={pending} className={adminInput} />
        </FieldLabel>
      </div>
      <button type="button" onClick={search} disabled={pending || !from || !to} className={button}>
        {pending ? 'Please wait…' : 'Search'}
      </button>

      {found && (
        <>
          <p>{found.total} Delivered/Cancelled order(s) found.{found.total > found.orders.length && ` Showing the first ${found.orders.length} in the list.`}</p>
          {found.total > 0 && (
            <>
              <a href={`/api/admin/orders/export?from=${from}&to=${to}`} download className={button}>Download CSV</a>
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={picked.size === found.orders.length} onChange={(e) => setPicked(new Set(e.target.checked ? found.orders.map((o) => o.id) : []))} />
                Select all in list
              </label>
              <ul className="max-h-64 overflow-y-auto rounded-lg border">
                {found.orders.map((o) => (
                  <li key={o.id} className="border-b last:border-b-0">
                    <label className="flex items-center gap-2 px-2 py-1.5 text-xs">
                      <input type="checkbox" checked={picked.has(o.id)} onChange={() => toggle(o.id)} />
                      <span>{o.order_number} · {o.customer_name} · ৳{o.total} · {o.status} · {new Date(o.created_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' })}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => remove(false)} disabled={pending || !picked.size} className={`${button} border-destructive text-destructive`}>
                  Delete selected ({picked.size})
                </button>
                <button type="button" onClick={() => remove(true)} disabled={pending} className={`${button} border-destructive text-destructive`}>
                  Delete all {found.total}
                </button>
              </div>
            </>
          )}
        </>
      )}
      <p className="text-muted-foreground">Active orders cannot be deleted. Deleted orders cannot be restored and are also removed from reports.</p>
    </div>
  )
}
