'use client'

import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { cutout } from '@/lib/cutout'
import { formatBDT, formatDate } from '@/lib/format'
import { PAYMENT_STATUS_LABELS, type Order } from '@/lib/types'
import './invoice-receipt.css'

interface Props {
  order: Pick<Order, 'order_number' | 'created_at' | 'customer_name' | 'phone' | 'address' | 'thana' | 'district' | 'delivery_note' | 'payment_method' | 'payment_status' | 'trx_id' | 'subtotal' | 'discount' | 'coupon_code' | 'shipping_fee' | 'total' | 'order_items'>
  storeName: string
  phone: string
  email: string
  methodLabel: string
}

const W = 1080
const PAD = 116
const ACCENT = '#8c1d38'
const INK = '#2b2024'
const SOFT = '#7d7067'
const SERIF = 'Georgia, "Times New Roman", serif'
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Bengali", sans-serif'

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width <= width) {
      line = next
      continue
    }
    if (line) lines.push(line)
    line = ''
    // A single word wider than the column is broken by letters.
    for (const ch of word) {
      if (ctx.measureText(line + ch).width > width) {
        lines.push(line)
        line = ''
      }
      line += ch
    }
  }
  if (line) lines.push(line)
  return lines
}

/** Draws the receipt once to measure its height, then again at that size. */
function draw(canvas: HTMLCanvasElement, props: Props, images: (HTMLImageElement | null)[], height: number) {
  const { order, storeName, phone, email, methodLabel } = props
  canvas.width = W
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = ACCENT
  ctx.fillRect(0, 0, W, height)

  // Paper with a torn bottom edge.
  const bottom = height - 56
  ctx.fillStyle = '#fffaf1'
  ctx.beginPath()
  ctx.moveTo(56, 56)
  ctx.lineTo(W - 56, 56)
  for (let i = 0; i <= 44; i++) ctx.lineTo(W - 56 - (i * (W - 112)) / 44, bottom - (i % 2 ? 0 : 20))
  ctx.closePath()
  ctx.fill()

  const text = (value: string, x: number, y: number, font: string, color = INK, align: CanvasTextAlign = 'left') => {
    ctx.font = font
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(value, x, y)
  }
  const block = (value: string, x: number, y: number, width: number, font: string, color = INK, align: CanvasTextAlign = 'left') => {
    ctx.font = font
    for (const line of wrap(ctx, value, width)) {
      text(line, x, y, font, color, align)
      y += 40
    }
    return y
  }
  const rule = (y: number, dashed = false) => {
    ctx.strokeStyle = '#dfd3c0'
    ctx.lineWidth = 2
    ctx.setLineDash(dashed ? [12, 9] : [])
    ctx.beginPath()
    ctx.moveTo(PAD, y)
    ctx.lineTo(W - PAD, y)
    ctx.stroke()
    ctx.setLineDash([])
  }
  const right = W - PAD
  const full = right - PAD

  // Stamp
  ctx.save()
  ctx.translate(right - 70, 176)
  ctx.rotate(-0.17)
  ctx.fillStyle = ACCENT
  ctx.beginPath()
  ctx.arc(0, 0, 70, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#fffaf1'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(0, 0, 58, 0, Math.PI * 2)
  ctx.stroke()
  text(Array.from(storeName)[0]?.toUpperCase() ?? '', 0, 24, `italic bold 68px ${SERIF}`, '#fffaf1', 'center')
  ctx.restore()

  let y = block(storeName.toUpperCase(), PAD, 140, full - 180, `bold 30px ${SANS}`, ACCENT)
  text('Invoice', PAD, y + 58, `italic 76px ${SERIF}`, ACCENT)
  y += 114
  rule(y)

  text('ORDER ID', PAD, y + 46, `22px ${SANS}`, SOFT)
  text(order.order_number, PAD, y + 88, `bold 29px ${SANS}`)
  text('DATE & TIME', right, y + 46, `22px ${SANS}`, SOFT, 'right')
  text(formatDate(order.created_at), right, y + 88, `29px ${SANS}`, INK, 'right')
  y += 120
  rule(y)

  text('DELIVER TO', PAD, y + 46, `22px ${SANS}`, SOFT)
  text('PAYMENT', right, y + 46, `22px ${SANS}`, SOFT, 'right')
  let left = y + 88
  for (const line of [order.customer_name, order.phone, order.address, `${order.thana}, ${order.district}`]) {
    left = block(line, PAD, left, 500, `28px ${SANS}`)
  }
  if (order.delivery_note) left = block(`Note: ${order.delivery_note}`, PAD, left, 500, `italic 26px ${SANS}`, SOFT)
  let side = block(methodLabel, right, y + 88, 300, `28px ${SANS}`, INK, 'right')
  if (order.trx_id) side = block(`TrxID: ${order.trx_id}`, right, side, 300, `26px ${SANS}`, INK, 'right')
  side = block(PAYMENT_STATUS_LABELS[order.payment_status], right, side, 300, `26px ${SANS}`, SOFT, 'right')
  y = Math.max(left, side)
  rule(y)

  order.order_items.forEach((item, i) => {
    const img = images[i]
    ctx.fillStyle = '#f0e9dc'
    ctx.fillRect(PAD, y + 22, 96, 116)
    if (img) {
      const scale = Math.min(96 / img.width, 116 / img.height)
      ctx.drawImage(img, PAD + (96 - img.width * scale) / 2, y + 22 + (116 - img.height * scale) / 2, img.width * scale, img.height * scale)
    }
    text(formatBDT(item.line_total), right, y + 70, `bold 31px ${SANS}`, INK, 'right')
    let ty = block(item.product_name, PAD + 124, y + 62, 480, `bold 30px ${SANS}`)
    const detail = `Size ${item.size}${item.color ? ` · ${item.color}` : ''} · ${item.quantity} × ${formatBDT(item.unit_price)}`
    ty = block(detail, PAD + 124, ty, 620, `24px ${SANS}`, SOFT)
    y = Math.max(y + 160, ty)
    rule(y)
  })

  const row = (label: string, value: string) => {
    y += 50
    text(label, PAD, y, `28px ${SANS}`)
    text(value, right, y, `28px ${SANS}`, INK, 'right')
  }
  row('Subtotal', formatBDT(order.subtotal))
  if (Number(order.discount) > 0) row(`Discount${order.coupon_code ? ` (${order.coupon_code})` : ''}`, `-${formatBDT(order.discount)}`)
  row('Delivery', Number(order.shipping_fee) === 0 ? 'Free' : formatBDT(order.shipping_fee))
  y += 36
  rule(y, true)
  y += 82
  text('Total', PAD, y, `italic 50px ${SERIF}`, ACCENT)
  text(formatBDT(order.total), right, y, `italic bold 66px ${SERIF}`, ACCENT, 'right')
  y += 24
  if (order.payment_method === 'cod') y = block(`Pay ${formatBDT(order.total)} in cash to the rider.`, PAD, y + 36, full, `24px ${SANS}`, SOFT)
  const contact = [phone, email].filter(Boolean).join('  ·  ')
  if (contact) y = block(contact, W / 2, y + 40, full, `24px ${SANS}`, SOFT, 'center')
  return y + 130
}

export function InvoiceReceipt(props: Props) {
  const [url, setUrl] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const { order, storeName, phone, email, methodLabel } = props

  useEffect(() => {
    let cancelled = false
    async function render() {
      try {
        const data = { order, storeName, phone, email, methodLabel }
        const images = await Promise.all(order.order_items.map((i) => (i.image_url ? loadImage(cutout(i.image_url)) : null)))
        const canvas = document.createElement('canvas')
        const height = draw(canvas, data, images, 2000)
        draw(canvas, data, images, height)
        if (!cancelled) setUrl(canvas.toDataURL('image/png'))
      } catch {
        if (!cancelled) setFailed(true)
      }
    }
    void render()
    return () => {
      cancelled = true
    }
  }, [order, storeName, phone, email, methodLabel])

  if (failed) return <p className="no-print text-center text-sm">The invoice picture could not be made. Use Print invoice below.</p>

  return (
    <div className="no-print mx-auto max-w-md">
      <div className="receipt-slot">
        {url ? (
          <img className="receipt-paper" src={url} alt={`Invoice ${order.order_number}`} />
        ) : (
          <p className="py-20 text-center text-sm text-white">Preparing your invoice…</p>
        )}
      </div>
      {url && (
        <>
          <a
            href={url}
            download={`invoice-${order.order_number}.png`}
            className="mt-4 flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
          >
            <Download className="size-4" aria-hidden /> Download invoice (image)
          </a>
          <p className="mt-2 text-center text-xs text-muted-foreground">If nothing downloads, press and hold the invoice and choose Save image.</p>
        </>
      )}
    </div>
  )
}
