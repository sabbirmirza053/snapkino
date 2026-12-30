'use client'

import { useEffect, useState } from 'react'
import { Minus, Plus, Ruler } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useCart, MAX_PER_LINE } from '@/components/store/cart-context'
import { cutout } from '@/lib/cutout'
import { sizePrice } from '@/lib/pricing'
import { formatBDT } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Product, Size, SizeGuideRow } from '@/lib/types'

export function QuickViewModal({
  product,
  sizeGuide,
  onClose,
}: {
  product: Product | null
  sizeGuide: SizeGuideRow[]
  onClose: () => void
}) {
  const { add } = useCart()
  const [side, setSide] = useState<'front' | 'back'>('front')
  const [size, setSize] = useState<Size | null>(null)
  const [color, setColor] = useState('')
  const [qty, setQty] = useState(1)
  const [showGuide, setShowGuide] = useState(false)

  useEffect(() => {
    if (!product) return
    setSide('front')
    setQty(1)
    setShowGuide(false)
    setColor(product.colors[0]?.name ?? '')
    const firstInStock = product.product_variants.find((v) => v.stock > 0)
    setSize(firstInStock?.size ?? null)
  }, [product])

  if (!product) return null

  const stockFor = (s: Size) => product.product_variants.find((v) => v.size === s)?.stock ?? 0
  const selectedStock = size ? stockFor(size) : 0
  const price = sizePrice(product.price, product.product_variants.find((v) => v.size === size))
  const discounted = price < product.price
  const oldPrice = discounted ? product.price : product.compare_at_price && product.compare_at_price > price ? product.compare_at_price : null
  const maxQty = Math.min(selectedStock, MAX_PER_LINE)
  const allOut = product.product_variants.every((v) => v.stock <= 0)
  // Only show guide rows that have measurements and match this product's sizes.
  const guideRows = sizeGuide.filter(
    (r) => (r.chest || r.length || r.shoulder) && product.product_variants.some((v) => v.size === r.size),
  )
  const image = side === 'back' && product.back_image_url ? product.back_image_url : product.front_image_url

  function handleAdd() {
    if (!product || !size || selectedStock <= 0) return
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.front_image_url,
      price,
      size,
      color,
      quantity: qty,
      maxStock: selectedStock,
    })
    toast.success(`${product.name} (${size}) added to your bag`)
    onClose()
  }

  return (
    <Dialog open={!!product} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="scene-blur block h-dvh w-screen max-w-none overflow-y-auto rounded-none p-0 sm:max-w-none [&>[data-slot=dialog-close]]:bg-white [&>[data-slot=dialog-close]]:text-black">
        <div className="mx-auto grid min-h-full max-w-5xl content-center gap-4 p-4 pt-14 md:grid-cols-2">
          <div className="relative self-center pb-12">
            <div aria-hidden className="mx-auto h-1.5 w-4/5 rounded-full bg-zinc-300 shadow" />
            <img
              src={cutout(image)}
              alt={`${product.name}, ${side} view`}
              className="h-[45dvh] w-full object-contain drop-shadow-2xl md:h-[70dvh]"
            />
            {product.back_image_url && (
              <div role="tablist" aria-label="Garment view" className="glass absolute bottom-3 left-1/2 flex -translate-x-1/2 rounded-full p-1">
                {(['front', 'back'] as const).map((s) => (
                  <button
                    key={s}
                    role="tab"
                    type="button"
                    aria-selected={side === s}
                    onClick={() => setSide(s)}
                    className={cn(
                      'rounded-full px-4 py-1 text-xs font-semibold capitalize transition-colors',
                      side === s ? 'bg-primary text-primary-foreground' : 'text-foreground',
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="glass flex flex-col gap-4 self-center rounded-2xl border border-white/50 p-5 text-foreground">
            <div className="flex flex-col gap-1 pr-6">
              <p className="w-fit rounded-full bg-black px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-white">{product.category}</p>
              <DialogTitle className="font-display text-2xl font-bold text-balance">{product.name}</DialogTitle>
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold text-primary">{formatBDT(price)}</span>
                {oldPrice && <span className="text-sm text-muted-foreground line-through">{formatBDT(oldPrice)}</span>}
                {oldPrice && <span className="rounded-full bg-black px-2 py-0.5 text-xs font-semibold text-white">Save {formatBDT(oldPrice - price)}</span>}
              </div>
            </div>

            <DialogDescription className="leading-relaxed text-foreground/80">{product.description}</DialogDescription>

            {product.fit_notes && (
              <p className="rounded-xl bg-secondary px-3 py-2 text-sm leading-relaxed">
                <span className="font-semibold">Fit notes: </span>
                {product.fit_notes}
              </p>
            )}

            {product.colors.length > 0 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-sm font-semibold">
                  Color: <span className="font-normal text-muted-foreground">{color}</span>
                </legend>
                <div className="flex gap-2">
                  {product.colors.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      aria-pressed={color === c.name}
                      aria-label={c.name}
                      title={c.name}
                      onClick={() => setColor(c.name)}
                      className={cn(
                        'size-8 rounded-full border-2 ring-offset-2 ring-offset-popover transition',
                        color === c.name ? 'border-foreground ring-2 ring-ring' : 'border-border',
                      )}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </fieldset>
            )}

            <fieldset className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <legend className="text-sm font-semibold">Size</legend>
                {guideRows.length > 0 && <button
                  type="button"
                  onClick={() => setShowGuide((v) => !v)}
                  aria-expanded={showGuide}
                  className="flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                >
                  <Ruler className="size-3.5" aria-hidden /> Size Guide
                </button>}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {product.product_variants.map(({ size: s }) => {
                  const stock = stockFor(s)
                  const out = stock <= 0
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={out}
                      aria-pressed={size === s}
                      onClick={() => {
                        setSize(s)
                        setQty(1)
                      }}
                      className={cn(
                        'flex flex-col items-center rounded-xl border px-2 py-2 text-sm font-semibold transition',
                        size === s ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary',
                        out && 'cursor-not-allowed opacity-45 line-through',
                      )}
                    >
                      {s}
                      <span className="text-[11px] font-normal no-underline">{out ? 'Out of Stock' : stock <= 3 ? `${stock} left` : 'In stock'}</span>
                    </button>
                  )
                })}
              </div>
              {showGuide && guideRows.length > 0 && (
                <table className="mt-2 w-full overflow-hidden rounded-xl border text-sm">
                  <caption className="sr-only">Size guide in inches</caption>
                  <thead className="bg-secondary text-left">
                    <tr>
                      <th className="px-3 py-1.5">Size</th>
                      <th className="px-3 py-1.5">Chest</th>
                      <th className="px-3 py-1.5">Length</th>
                      <th className="px-3 py-1.5">Shoulder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guideRows.map((r) => (
                      <tr key={r.size} className="border-t">
                        <td className="px-3 py-1.5 font-semibold">{r.size}</td>
                        <td className="px-3 py-1.5">{r.chest}&quot;</td>
                        <td className="px-3 py-1.5">{r.length}&quot;</td>
                        <td className="px-3 py-1.5">{r.shoulder}&quot;</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </fieldset>

            <div className="mt-auto flex items-center gap-3">
              <div className="flex items-center rounded-full border bg-card">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2.5 disabled:opacity-40"
                >
                  <Minus className="size-4" />
                </button>
                <span aria-live="polite" className="w-6 text-center text-sm font-semibold">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={qty >= maxQty}
                  onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                  className="p-2.5 disabled:opacity-40"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleAdd}
                disabled={allOut || !size || selectedStock <= 0}
                className="flex-1 rounded-full bg-black px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {allOut ? 'Out of Stock' : `Add to bag · ${formatBDT(price * qty)}`}
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
