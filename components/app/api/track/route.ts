import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { BD_PHONE_REGEX } from '@/lib/format'

const NOT_FOUND = 'No order matches that Order ID and phone number.'

export async function POST(request: Request) {
  const ip = await clientIp()
  if (!rateLimit(`track:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many lookups. Please try again in a few minutes.' }, { status: 429 })
  }
  const body = await request.json().catch(() => ({}))
  const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim().toUpperCase() : ''
  const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
  if (!/^SK\d{6}-[A-F0-9]{6}$/.test(orderNumber) || !BD_PHONE_REGEX.test(phone)) {
    return NextResponse.json({ error: 'Enter a valid Order ID (e.g. SK261228-A1B2C3) and the 11-digit phone used at checkout.' }, { status: 400 })
  }
  const supabase = createServiceClient()
  const { data, error } = await supabase.rpc('track_order', { p_order_number: orderNumber, p_phone: phone })
  if (error) {
    console.error('[snapkino] track_order failed:', error.message)
    return NextResponse.json({ error: 'Tracking is temporarily unavailable.' }, { status: 500 })
  }
  if (!data) return NextResponse.json({ error: NOT_FOUND }, { status: 404 })
  return NextResponse.json(data)
}
