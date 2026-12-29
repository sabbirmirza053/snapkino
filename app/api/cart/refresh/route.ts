import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { clientIp, rateLimit } from '@/lib/rate-limit'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Current price and stock for the products in a bag. Hidden or deleted products are left out. */
export async function POST(request: Request) {
  const ip = await clientIp()
  if (!rateLimit(`cart:${ip}`, 60, 10 * 60 * 1000)) {
    return NextResponse.json({ error: 'Too many requests. Please try again later.' }, { status: 429 })
  }
  const body = await request.json().catch(() => null)
  const ids: string[] = Array.isArray(body?.ids)
    ? body.ids.filter((i: unknown): i is string => typeof i === 'string' && UUID.test(i)).slice(0, 100)
    : []
  if (!ids.length) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('products')
    .select('id, name, price, front_image_url, product_variants(size, stock)')
    .in('id', ids)
    .eq('is_active', true)
  if (error) return NextResponse.json({ error: 'Could not check your bag.' }, { status: 500 })
  return NextResponse.json({ products: data }, { headers: { 'Cache-Control': 'no-store' } })
}
