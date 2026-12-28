import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { clientIp, rateLimit } from '@/lib/rate-limit'

const GENERIC = 'This coupon is invalid or does not apply to your bag.'

/** Preview only. The final discount is always recomputed inside place_order. */
export async function POST(request: Request) {
  const ip = await clientIp()
  if (!rateLimit(`coupon:${ip}`, 15, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many attempts. Please try again later.' }, { status: 429 })
  }

  const body = await request.json().catch(() => ({}))
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase().slice(0, 32) : ''
  const subtotal = Number(body.subtotal)
  if (!/^[A-Z0-9_-]{3,32}$/.test(code) || !Number.isFinite(subtotal) || subtotal < 0) {
    return NextResponse.json({ error: GENERIC }, { status: 400 })
  }

  const supabase = createServiceClient()
  const { data: c } = await supabase
    .from('coupons')
    .select('code, discount_type, value, min_subtotal, max_discount, usage_limit, used_count, starts_at, expires_at, is_active')
    .eq('code', code)
    .maybeSingle()

  const now = Date.now()
  if (
    !c ||
    !c.is_active ||
    (c.starts_at && new Date(c.starts_at).getTime() > now) ||
    (c.expires_at && new Date(c.expires_at).getTime() < now) ||
    (c.usage_limit != null && c.used_count >= c.usage_limit)
  ) {
    return NextResponse.json({ error: GENERIC }, { status: 400 })
  }
  if (subtotal < Number(c.min_subtotal)) {
    return NextResponse.json({ error: `Add items worth at least ৳${Number(c.min_subtotal)} to use this coupon.` }, { status: 400 })
  }

  let discount = c.discount_type === 'percent' ? Math.round((subtotal * Number(c.value)) / 100) : Number(c.value)
  if (c.max_discount != null) discount = Math.min(discount, Number(c.max_discount))
  discount = Math.min(discount, subtotal)

  return NextResponse.json({
    code: c.code,
    discount,
    label: c.discount_type === 'percent' ? `${Number(c.value)}% off` : `৳${Number(c.value)} off`,
  })
}
