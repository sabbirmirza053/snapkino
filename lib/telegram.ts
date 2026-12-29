import 'server-only'
import { createServiceClient } from '@/lib/supabase/service'

type Item = { product_name: string; size: string; color: string; quantity: number; line_total: number }

/** Sends a new-order alert. Never throws, so it cannot break checkout. */
export async function notifyNewOrder(orderId: string) {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
    const chatId = process.env.TELEGRAM_CHAT_ID?.trim()
    if (!token || !chatId) {
      console.warn('[snapkino] telegram skipped: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set')
      return
    }

    const { data: o, error } = await createServiceClient()
      .from('orders')
      .select(
        'order_number, customer_name, phone, district, thana, address, delivery_note, total, shipping_fee, discount, payment_method, trx_id, order_items(product_name, size, color, quantity, line_total)',
      )
      .eq('id', orderId)
      .single()
    if (error || !o) {
      console.error('[snapkino] telegram: could not load order', orderId, error?.code)
      return
    }

    const items = (o.order_items as Item[])
      .map((i) => `• ${i.product_name} (${[i.size, i.color].filter(Boolean).join(', ')}) × ${i.quantity} = ৳${i.line_total}`)
      .join('\n')

    const text = [
      '🛒 নতুন অর্ডার!',
      '',
      `Order ID: ${o.order_number}`,
      `Name: ${o.customer_name}`,
      `Phone: ${o.phone}`,
      `Address: ${o.address}, ${o.thana}, ${o.district}`,
      o.delivery_note ? `Note: ${o.delivery_note}` : null,
      '',
      'Items:',
      items,
      '',
      `Delivery: ৳${o.shipping_fee}`,
      Number(o.discount) > 0 && `Discount: -৳${o.discount}`,
      `Total: ৳${o.total}`,
      `Payment: ${o.payment_method}${o.trx_id ? ` (TrxID: ${o.trx_id})` : ''}`,
    ]
      .filter((line) => typeof line === 'string')
      .join('\n')

    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Telegram rejects messages longer than 4096 characters.
      body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 4096) }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { description?: string } | null
      console.error('[snapkino] telegram failed:', res.status, body?.description)
    }
  } catch (e) {
    // Log the error name only: fetch errors can include the URL, which holds the token.
    console.error('[snapkino] telegram failed:', e instanceof Error ? e.name : 'unknown')
  }
}
