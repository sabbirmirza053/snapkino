import { NextResponse, type NextRequest } from 'next/server'
import { AdminAuthError, requireAdmin } from '@/lib/auth'
import { ORDER_STATUSES, PAYMENT_STATUSES } from '@/lib/types'

function csvCell(v: unknown) {
  let s = v == null ? '' : String(v)
  // Neutralize spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export async function GET(request: NextRequest) {
  let supabase
  try {
    ;({ supabase } = await requireAdmin())
  } catch (e) {
    if (e instanceof AdminAuthError) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    throw e
  }

  const status = request.nextUrl.searchParams.get('status')
  const payment = request.nextUrl.searchParams.get('payment')
  let query = supabase.from('orders').select('*, order_items(product_name, size, color, quantity)').order('created_at', { ascending: false }).limit(5000)
  if (status && (ORDER_STATUSES as readonly string[]).includes(status)) query = query.eq('status', status)
  if (payment && (PAYMENT_STATUSES as readonly string[]).includes(payment)) query = query.eq('payment_status', payment)
  const { data, error } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const header = ['order_number', 'created_at', 'status', 'payment_method', 'payment_status', 'trx_id', 'payer_number', 'customer_name', 'phone', 'district', 'thana', 'address', 'items', 'subtotal', 'discount', 'shipping_fee', 'total', 'coupon_code', 'courier_name', 'courier_tracking_id']
  const rows = (data ?? []).map((o) =>
    [
      o.order_number, o.created_at, o.status, o.payment_method, o.payment_status, o.trx_id, o.payer_number,
      o.customer_name, o.phone, o.district, o.thana, o.address,
      (o.order_items as { product_name: string; size: string; color: string; quantity: number }[])
        .map((i) => `${i.product_name} ${i.size}${i.color ? ` ${i.color}` : ''} x${i.quantity}`).join(' | '),
      o.subtotal, o.discount, o.shipping_fee, o.total, o.coupon_code, o.courier_name, o.courier_tracking_id,
    ].map(csvCell).join(','),
  )
  const csv = '\uFEFF' + [header.join(','), ...rows].join('\r\n')
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="snapkino-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
