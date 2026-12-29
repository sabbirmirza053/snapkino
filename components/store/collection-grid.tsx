'use client'

import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { useCart } from '@/components/store/cart-context'
import { cutout } from '@/lib/cutout'
import { useQuickView } from '@/components/store/quick-view-context'
import { formatBDT } from '@/lib/format'
import { cn } from '@/lib/utils'
import { SIZES, type Product, type Size } from '@/lib/types'

export function CollectionGrid({ products }: { products: Product[] }) {
  const { open } = useQuickView()
  const { add, setOpen } = useCart()
  const [picked, setPicked] = useState<Record<string, Size>>({})
  const categories = useMemo(() => ['All', ...Array.from(new Set(products.map((p) => p.category)))], [products])
  const [filter, setFilter] = useState('All')
  const visible = filter === 'All' ? products : products.filter((p) => p.category === filter)

  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={filter === c}
            onClick={() => setFilter(c)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm font-medium transition-colors',
              filter === c ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary',
            )}
          >
            {c}
          </button>
        ))}
      </div>

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3 md:gap-5">
        {visible.map((p, i) => {
          const inStock = p.product_variants.filter((v) => v.stock > 0)
          const variant = inStock.find((v) => v.size === picked[p.id]) ?? inStock[0]
          return (
            <li key={p.id} className="flex flex-col gap-2 rounded-2xl border bg-white p-3 text-black">
              <div className="flex justify-between text-xs font-bold">
                <span>#{String(i + 1).padStart(2, '0')}</span>
                <span className="rounded-full bg-black px-2 py-0.5 text-white">{formatBDT(p.price)}</span>
              </div>
              <button type="button" onClick={() => open(p)} aria-label={`Quick view ${p.name}`} className="scene rounded-xl p-3">
                <img src={cutout(p.front_image_url)} alt="" className="aspect-square w-full object-contain drop-shadow-lg" />
              </button>
              <p className="text-sm font-bold">{p.name}</p>
              <p className="line-clamp-2 text-xs text-zinc-600">{p.description}</p>
              <div role="group" aria-label={`Size for ${p.name}`} className="mt-auto flex justify-end gap-1">
                {SIZES.map((s) => (
                  <button key={s} type="button" disabled={!inStock.some((v) => v.size === s)} aria-pressed={variant?.size === s}
                    onClick={() => setPicked((x) => ({ ...x, [p.id]: s }))}
                    className={cn('size-7 rounded text-xs font-semibold disabled:line-through disabled:opacity-30', variant?.size === s && 'bg-black text-white')}>
                    {s}
                  </button>
                ))}
              </div>
              <button type="button" disabled={!variant} className="rounded-full bg-black py-2.5 text-xs font-semibold text-white disabled:opacity-40"
                onClick={() => {
                  if (!variant) return
                  add({ productId: p.id, slug: p.slug, name: p.name, image: p.front_image_url, price: p.price, size: variant.size, color: p.colors[0]?.name ?? '', quantity: 1, maxStock: variant.stock })
                  toast.success(`${p.name} (${variant.size}) added to your bag`)
                  setOpen(true)
                }}>
                {!variant ? 'Sold out' : p.colors.length > 1 ? `+ Add to bag (${p.colors[0].name})` : '+ Add to bag'}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
