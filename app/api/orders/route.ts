import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { clientIp, rateLimit } from '@/lib/rate-limit'
import { BD_DISTRICTS, BD_PHONE_REGEX } from '@/lib/format'
import { SIZES } from '@/lib/types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ERROR_MESSAGES: Record<string, string> = {
  EMPTY_CART: 'Your bag is empty.',
  TOO_MANY_ITEMS: 'Too many items in one order. Please split it into smaller orders.',
  INVALID_ZONE: 'Please choose a delivery zone.',
  INVALID_PAYMENT: 'That payment method is not available right now.',
  TRX_REQUIRED: 'Enter a valid Transaction ID (6-20 letters and numbers).',
  TRX_DUPLICATE: 'This Transaction ID has already been used for another order.',
  INVALID_QUANTITY: 'Quantities must be between 1 and 10 per item.',
  PRODUCT_UNAVAILABLE: 'One of the items in your bag is no longer available.',
  SIZE_UNAVAILABLE: 'One of the selected sizes is no longer available.',
  INVALID_COUPON: 'That coupon is invalid, expired, or does not apply to this order.',
}

function str(v: unknown, max: number) {
  return typeof v === 'string' ? v.trim().slice(0, max) : ''
}

export async function POST(request: Request) {
  const ip = await clientIp()
  if (!rateLimit(`order:${ip}`, 8, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes and try again.' }, { status: 429 })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const customer_name = str(body.customer_name, 80)
  const phone = str(body.phone, 11)
  const district = str(body.district, 40)
  const thana = str(body.thana, 60)
  const address = str(body.address, 300)
  const delivery_note = str(body.delivery_note, 300)
  const shipping_zone = str(body.shipping_zone, 40)
  const payment_method = str(body.payment_method, 10)
  const trx_id = str(body.trx_id, 20).toUpperCase()
  const payer_number = str(body.payer_number, 11)
  const coupon_code = str(body.coupon_code, 32).toUpperCase()
  const idempotency_key = str(body.idempotency_key, 36)

  const errors: Record<string, string> = {}
  if (customer_name.length < 2) errors.customer_name = 'Enter your full name.'
  if (!BD_PHONE_REGEX.test(phone)) errors.phone = 'Enter a valid BD number like 01712345678.'
  if (!BD_DISTRICTS.includes(district)) errors.district = 'Choose your district.'
  if (thana.length < 2) errors.thana = 'Enter your thana / area.'
  if (address.length < 8) errors.address = 'Enter your full address (house, road, area).'
  if (payer_number && !BD_PHONE_REGEX.test(payer_number)) errors.payer_number = 'Enter the 11-digit number you paid from.'
  if (!UUID.test(idempotency_key)) errors.form = 'Please refresh the page and try again.'

  const rawItems = Array.isArray(body.items) ? body.items : []
  if (rawItems.length === 0 || rawItems.length > 30) errors.form = 'Your bag is empty or too large.'

  // Merge duplicate product+size lines so stock and quantity caps apply to the aggregate.
  const merged = new Map<string, { product_id: string; size: string; color: string; quantity: number }>()
  for (const raw of rawItems as Record<string, unknown>[]) {
    const product_id = str(raw?.product_id, 36)
    const size = str(raw?.size, 2)
    const quantity = Number(raw?.quantity)
    if (!UUID.test(product_id) || !(SIZES as readonly string[]).includes(size) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      errors.form = 'Your bag contains an invalid item. Please review it.'
      break
    }
    const key = `${product_id}:${size}`
    const existing = merged.get(key)
    if (existing) existing.quantity += quantity
    else merged.set(key, { product_id, size, color: str(raw?.color, 40), quantity })
  }
  for (const item of merged.values()) {
    if (item.quantity > 10) errors.form = 'Maximum 10 pieces per size of each item.'
  }

  if (Object.keys(errors).length) {
    return NextResponse.json({ error: errors.form ?? 'Please fix the highlighted fields.', fields: errors }, { status: 400 })
  }

  const supabase = createServiceClient()
  const { data, error } = await supabase.rpc('place_order', {
    payload: {
      customer_name,
      phone,
      district,
      thana,
      address,
      delivery_note,
      shipping_zone,
      payment_method,
      trx_id,
      payer_number,
      coupon_code,
      idempotency_key,
      items: Array.from(merged.values()),
    },
  })

  if (error) {
    const code = error.message.split(':')[0]
    if (code === 'OUT_OF_STOCK') {
      const [, name, size] = error.message.split(':')
      return NextResponse.json({ error: `${name} in size ${size} just sold out or has fewer pieces left. Please update your bag.` }, { status: 409 })
    }
    const message = ERROR_MESSAGES[code]
    if (message) return NextResponse.json({ error: message }, { status: 400 })
    console.error('[snapkino] place_order failed:', error.message)
    return NextResponse.json({ error: 'We could not place your order. Please try again.' }, { status: 500 })
  }

  return NextResponse.json({
    orderNumber: data.order_number,
    accessToken: data.access_token,
  })
}
