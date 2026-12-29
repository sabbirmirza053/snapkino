'use server'

import { revalidatePath } from 'next/cache'
import { AdminAuthError, requireAdmin } from '@/lib/auth'
import { BD_PHONE_REGEX } from '@/lib/format'
import { ORDER_STATUSES, type OrderStatus } from '@/lib/types'
import type { ActionResult } from '@/lib/admin/actions'

async function guarded(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await fn()
  } catch (e) {
    if (e instanceof AdminAuthError) return { ok: false, error: 'You do not have permission for this.' }
    console.error('[snapkino] admin action failed:', e)
    return { ok: false, error: 'Something went wrong. Please check and try again.' }
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function bulkUpdateStatus(ids: string[], status: OrderStatus) {
  return guarded(async () => {
    const { supabase } = await requireAdmin(['admin', 'manager', 'packer'])
    const list = ids.filter((i) => UUID.test(i)).slice(0, 100)
    if (!list.length || !ORDER_STATUSES.includes(status)) return { ok: false, error: 'Select orders and a status.' }
    let done = 0
    let failed = 0
    for (const id of list) {
      const { data, error } =
        status === 'cancelled'
          ? await supabase.rpc('cancel_order', { p_order_id: id }).then((r) => ({ data: [id], error: r.error }))
          : await supabase.from('orders').update({ status, updated_at: new Date().toISOString() }).eq('id', id).neq('status', 'cancelled').select('id')
      if (error || !data?.length) failed++
      else done++
    }
    revalidatePath('/admin')
    if (!done) return { ok: false, error: 'No orders were updated. The payment may not be verified, they may be cancelled, or your role does not allow this.' }
    return { ok: true, message: `${done} updated${failed ? `, ${failed} skipped (check payment verification)` : ''}.` }
  })
}

export async function bookSteadfast(orderId: string) {
  return guarded(async () => {
    const { supabase } = await requireAdmin(['admin', 'manager', 'packer'])
    const key = process.env.STEADFAST_API_KEY
    const secret = process.env.STEADFAST_SECRET_KEY
    if (!key || !secret) return { ok: false, error: 'Add STEADFAST_API_KEY and STEADFAST_SECRET_KEY in Vercel, then redeploy.' }
    const { data: o } = await supabase.from('orders').select('*').eq('id', orderId).single()
    if (!o) return { ok: false, error: 'Order not found.' }
    if (o.courier_tracking_id) return { ok: false, error: 'This order already has a tracking ID.' }
    if (!['pending', 'payment_verified', 'packed'].includes(o.status)) return { ok: false, error: 'This order cannot be booked in its current status.' }
    if (o.payment_method !== 'cod' && o.payment_status !== 'verified') return { ok: false, error: 'Verify the payment first.' }

    const res = await fetch('https://portal.packzy.com/api/v1/create_order', {
      method: 'POST',
      headers: { 'Api-Key': key, 'Secret-Key': secret, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoice: o.order_number,
        recipient_name: o.customer_name,
        recipient_phone: o.phone,
        recipient_address: `${o.address}, ${o.thana}, ${o.district}`.slice(0, 250),
        cod_amount: o.payment_method === 'cod' ? Number(o.total) : 0,
        note: o.delivery_note,
      }),
      signal: AbortSignal.timeout(15000),
    })
    const body = await res.json().catch(() => null)
    const code = body?.consignment?.tracking_code
    if (!res.ok || !code) {
      return { ok: false, error: `Steadfast did not accept it: ${body?.message ?? res.status}. Check the Steadfast panel before retrying.` }
    }
    const { error } = await supabase
      .from('orders')
      .update({ courier_name: 'Steadfast', courier_tracking_id: String(code), updated_at: new Date().toISOString() })
      .eq('id', orderId)
    if (error) return { ok: false, error: `Booked (${code}) but not saved. Enter this tracking ID by hand.` }
    revalidatePath('/admin')
    return { ok: true, message: `Booked. Tracking: ${code}` }
  })
}

export async function blockPhone(phone: string, block: boolean) {
  return guarded(async () => {
    const { supabase } = await requireAdmin(['admin', 'manager'])
    if (!BD_PHONE_REGEX.test(phone)) return { ok: false, error: 'Invalid phone number.' }
    const { error } = block
      ? await supabase.from('blocked_phones').upsert({ phone })
      : await supabase.from('blocked_phones').delete().eq('phone', phone)
    if (error) return { ok: false, error: error.message }
    revalidatePath('/admin/customers')
    return { ok: true, message: block ? 'COD blocked for this number.' : 'Number unblocked.' }
  })
}

export async function setStaffRole(fd: FormData) {
  return guarded(async () => {
    const { supabase, user } = await requireAdmin()
    const email = String(fd.get('email') ?? '').trim().toLowerCase()
    const role = String(fd.get('role') ?? '')
    if (!['customer', 'admin', 'manager', 'packer'].includes(role)) return { ok: false, error: 'Choose a role.' }
    if (email === user.email?.toLowerCase()) return { ok: false, error: 'You cannot change your own role.' }
    const { data, error } = await supabase.from('profiles').update({ role }).eq('email', email).select('id')
    if (error) return { ok: false, error: error.message }
    if (!data?.length) return { ok: false, error: 'No account with that email. Create it in Supabase → Authentication first.' }
    revalidatePath('/admin/staff')
    return { ok: true, message: 'Role saved.' }
  })
}
