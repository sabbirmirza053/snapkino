'use server'

import { revalidatePath } from 'next/cache'
import { AdminAuthError, requireAdmin } from '@/lib/auth'
import { countRange, dateRange, deleteIds, deleteRange, listRange } from '@/lib/admin/cleanup-core'
import { removeAllUnused } from '@/lib/admin/storage-cleanup'
import { createServiceClient } from '@/lib/supabase/service'

type Result = { ok: true; count: number } | { ok: false; error: string }

async function run(from: string, to: string, work: typeof countRange): Promise<Result> {
  try {
    // Owner only. The service client is used because RLS may not allow deleting orders.
    await requireAdmin()
    const range = dateRange(from, to)
    if (!range) return { ok: false, error: 'Choose a valid date range.' }
    return { ok: true, count: await work(createServiceClient(), range) }
  } catch (e) {
    if (e instanceof AdminAuthError) return { ok: false, error: 'You do not have permission for this.' }
    console.error('[snapkino] order cleanup failed:', e)
    return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' }
  }
}

export async function countOldOrders(from: string, to: string) {
  return run(from, to, countRange)
}

export async function deleteOldOrders(from: string, to: string) {
  const result = await run(from, to, deleteRange)
  revalidatePath('/admin', 'layout')
  return result
}

export async function deleteUnusedFiles(): Promise<Result> {
  try {
    await requireAdmin()
    const count = await removeAllUnused()
    revalidatePath('/admin', 'layout')
    return { ok: true, count }
  } catch (e) {
    if (e instanceof AdminAuthError) return { ok: false, error: 'You do not have permission for this.' }
    console.error('[snapkino] file cleanup failed:', e)
    return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' }
  }
}

export async function listOldOrders(from: string, to: string) {
  try {
    await requireAdmin()
    const range = dateRange(from, to)
    if (!range) return { ok: false as const, error: 'Choose a valid date range.' }
    const db = createServiceClient()
    const [orders, total] = await Promise.all([listRange(db, range), countRange(db, range)])
    return { ok: true as const, orders, total }
  } catch (e) {
    console.error('[snapkino] order list failed:', e)
    return { ok: false as const, error: 'Could not load orders.' }
  }
}

export async function deleteSelectedOrders(ids: string[]): Promise<Result> {
  try {
    await requireAdmin()
    const count = await deleteIds(createServiceClient(), ids)
    revalidatePath('/admin', 'layout')
    return { ok: true, count }
  } catch (e) {
    console.error('[snapkino] order delete failed:', e)
    return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' }
  }
}
