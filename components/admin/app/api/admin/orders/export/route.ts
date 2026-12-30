import { NextResponse, type NextRequest } from 'next/server'
import { AdminAuthError, requireAdmin } from '@/lib/auth'
import { FINISHED, dateRange } from '@/lib/admin/cleanup-core'
import { BD_PHONE_REGEX } from '@/lib/format'
import { ORDER_STATUSES, PAYMENT_STATUSES } from '@/lib/types'

function csvCell(v: unknown) {
  let s = v == null ? '' : String(v)
  // Neutralize spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

// Excel drops the leading 0 of a phone number unless the cell is marked as text this way.
// Only used for values that are exactly a BD phone number, so it cannot carry a formula.
function phoneCell(v: unknown) {
  const s = v == null ? '' : String(v)
  return BD_PHONE_REGEX.test(s) ? `="${s}"` : csvCell(s)
}

export async function GET(request: NextRequest) {
  let supabase
  try {
    ;({ supabase } = await requireAdmin(['admin', 'manager']))
  } catch (e) {
    if (e instanceof AdminAuthError) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    throw e
  }

  const status = request.nextUrl.searchParams.get('status')
  const payment = request.nextUrl.searchParams.get('payment')
  // Same clean-up as the search box on the Orders page.
  const search = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 40).replace(/[^A-Za-z0-9-]/g, '')
  // Date-range download from Settings: the same finished orders that can be deleted there.
  const from = request.nextUrl.searchParams.get('from')
  const to = request.nextUrl.searchParams.get('to')
  const range = from && to ? dateRange(from, to) : null
  if ((from || to) && !range) return NextResponse.json({ error: 'Invalid date range.' }, { status: 400 })
  const startedAt = new Date().toISOString()

  // Supabase returns a limited number of rows per request (1000 by default), so read in batches
  // until nothing is left. Orders placed during the export are left out so batches do not shift.
  const fetchBatch = (from: number) => {
    let query = supabase
      .from('orders')
      .select('*, order_items(product_name, size, color, quantity)')
      .lte('created_at', startedAt)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + 999)
    if (range) query = query.in('status', FINISHED).gte('created_at', range.start).lt('created_at', range.end)
    if (status && (ORDER_STATUSES as readonly string[]).includes(status)) query = query.eq('status', status)
    if (payment && (PAYMENT_STATUSES as readonly string[]).includes(payment)) query = query.eq('payment_status', payment)
    if (search) query = query.or(`order_number.ilike.%${search}%,phone.ilike.%${search}%,trx_id.ilike.%${search}%`)
    return query
  }

  const data: NonNullable<Awaited<ReturnType<typeof fetchBatch>>['data']> = []
  for (;;) {
    const { data: batch, error } = await fetchBatch(data.length)
    // Fail loudly rather than hand over a file with orders missing.
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!batch?.length) break
    data.push(...batch)
  }

  const header = ['order_number', 'created_at', 'status', 'payment_method', 'payment_status', 'trx_id', 'payer_number', 'customer_name', 'phone', 'district', 'thana', 'address', 'items', 'subtotal', 'discount', 'shipping_fee', 'total', 'coupon_code', 'courier_name', 'courier_tracking_id']
  const rows = data.map((o) =>
    [
      ...[o.order_number, o.created_at, o.status, o.payment_method, o.payment_status, o.trx_id].map(csvCell),
      phoneCell(o.payer_number),
      csvCell(o.customer_name),
      phoneCell(o.phone),
      ...[o.district, o.thana, o.address].map(csvCell),
      csvCell((o.order_items as { product_name: string; size: string; color: string; quantity: number }[])
        .map((i) => `${i.product_name} ${i.size}${i.color ? ` ${i.color}` : ''} x${i.quantity}`).join(' | ')),
      ...[o.subtotal, o.discount, o.shipping_fee, o.total, o.coupon_code, o.courier_name, o.courier_tracking_id].map(csvCell),
    ].join(','),
  )
  const csv = '\uFEFF' + [header.join(','), ...rows].join('\r\n')
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="snapkino-orders-${range ? `${from}_to_${to}` : new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
