import type { SupabaseClient } from '@supabase/supabase-js'

/** Only finished orders can be removed; running ones are never touched. */
export const FINISHED = ['delivered', 'cancelled']
const BATCH = 200

/** Turns two calendar dates (Bangladesh time) into a [start, end) range. */
export function dateRange(from: string, to: string) {
  const valid = /^\d{4}-\d{2}-\d{2}$/
  if (!valid.test(from) || !valid.test(to)) return null
  const start = new Date(`${from}T00:00:00+06:00`)
  const end = new Date(`${to}T00:00:00+06:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return null
  return { start: start.toISOString(), end: new Date(end.getTime() + 86_400_000).toISOString() }
}

type Range = NonNullable<ReturnType<typeof dateRange>>

export async function countRange(db: SupabaseClient, { start, end }: Range) {
  const { count, error } = await db
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .in('status', FINISHED)
    .gte('created_at', start)
    .lt('created_at', end)
  if (error) throw new Error(error.message)
  return count ?? 0
}

export async function deleteRange(db: SupabaseClient, { start, end }: Range) {
  let deleted = 0
  for (;;) {
    const { data, error } = await db.from('orders').select('id').in('status', FINISHED).gte('created_at', start).lt('created_at', end).limit(BATCH)
    if (error) throw new Error(error.message)
    if (!data.length) return deleted
    const ids = data.map((o) => o.id as string)
    const remove = () => db.from('orders').delete().in('id', ids).in('status', FINISHED).select('id')
    let res = await remove()
    // 23503: order_items does not cascade, so its rows have to go first.
    if (res.error?.code === '23503') {
      const items = await db.from('order_items').delete().in('order_id', ids)
      if (items.error) throw new Error(items.error.message)
      res = await remove()
    }
    if (res.error) throw new Error(res.error.message)
    if (!res.data.length) throw new Error('Orders could not be deleted.')
    deleted += res.data.length
  }
}

export const LIST_LIMIT = 500

export async function listRange(db: SupabaseClient, { start, end }: Range) {
  const { data, error } = await db
    .from('orders')
    .select('id, order_number, customer_name, total, status, created_at')
    .in('status', FINISHED)
    .gte('created_at', start)
    .lt('created_at', end)
    .order('created_at')
    .limit(LIST_LIMIT)
  if (error) throw new Error(error.message)
  return data as { id: string; order_number: string; customer_name: string; total: number; status: string; created_at: string }[]
}

/** Deletes only the chosen orders; running orders are still never touched. */
export async function deleteIds(db: SupabaseClient, ids: string[]) {
  let deleted = 0
  for (let i = 0; i < ids.length; i += 100) {
    const found = await db.from('orders').select('id').in('id', ids.slice(i, i + 100)).in('status', FINISHED)
    if (found.error) throw new Error(found.error.message)
    const chunk = found.data.map((o) => o.id as string)
    if (!chunk.length) continue
    const remove = () => db.from('orders').delete().in('id', chunk).in('status', FINISHED).select('id')
    let res = await remove()
    if (res.error?.code === '23503') {
      const items = await db.from('order_items').delete().in('order_id', chunk)
      if (items.error) throw new Error(items.error.message)
      res = await remove()
    }
    if (res.error) throw new Error(res.error.message)
    deleted += res.data.length
  }
  return deleted
}
