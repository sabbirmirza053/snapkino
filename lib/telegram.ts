import 'server-only'
import { createServiceClient } from '@/lib/supabase/service'

/** Sends a new-order alert. Does nothing until both env vars are set; never breaks checkout. */
export async function notifyNewOrder(orderId: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chat = process.env.TELEGRAM_CHAT_ID
  if (!token || !chat) return
  try {
    const { data: o } = await createServiceClient()
      .from('orders')
      .select('order_number, customer_name, phone, district, total, payment_method, trx_id, order_items(product_name, size, quantity)')
      .eq('id', orderId)
      .single()
    if (!o) return
    const items = (o.order_items as { product_name: string; size: string; quantity: number }[])
      .map((i) => `- ${i.product_name} (${i.size}) x${i.quantity}`)
      .join('\n')
    const text = `🛒 New order ${o.order_number}\n${o.customer_name}, ${o.phone}, ${o.district}\n${items}\nTotal: ৳${o.total} (${o.payment_method}${o.trx_id ? `, TrxID ${o.trx_id}` : ''})`
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) console.error('[snapkino] telegram failed:', res.status)
  } catch (e) {
    console.error('[snapkino] telegram failed:', e instanceof Error ? e.name : 'unknown')
  }
}
