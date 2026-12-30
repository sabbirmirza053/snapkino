import 'server-only'
import type { createClient } from '@/lib/supabase/server'
import { compareSizes } from '@/lib/sizes'

export type SizeStock = { size: string; stock: number; sold: number }
export type StockByProduct = Record<string, SizeStock[]>

type Client = Awaited<ReturnType<typeof createClient>>

/** Reads every row. Supabase returns at most 1000 per request. */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999)
    if (error) return null
    rows.push(...(data as T[]))
    if ((data as T[]).length < 1000) return rows
  }
}

/** Current stock and pieces sold (all orders except cancelled ones) for each product size. */
export async function readStock(supabase: Client): Promise<StockByProduct | null> {
  const variants = await readAll<{ product_id: string; size: string; stock: number }>((from, to) =>
    supabase.from('product_variants').select('product_id, size, stock').order('id').range(from, to),
  )
  const items = await readAll<{ product_id: string | null; size: string; quantity: number }>((from, to) =>
    supabase.from('order_items').select('product_id, size, quantity, orders!inner(status)').neq('orders.status', 'cancelled').order('id').range(from, to),
  )
  if (!variants || !items) return null

  const sold = new Map<string, number>()
  for (const i of items) {
    const key = `${i.product_id}:${i.size}`
    sold.set(key, (sold.get(key) ?? 0) + i.quantity)
  }
  const result: StockByProduct = {}
  for (const v of variants) {
    ;(result[v.product_id] ??= []).push({ size: v.size, stock: v.stock, sold: sold.get(`${v.product_id}:${v.size}`) ?? 0 })
  }
  for (const list of Object.values(result)) list.sort((a, b) => compareSizes(a.size, b.size))
  return result
}
