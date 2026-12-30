'use client'

import { useMemo, useState } from 'react'
import { cutout } from '@/lib/cutout'
import { useQuickView } from '@/components/store/quick-view-context'
import { formatBDT } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Product } from '@/lib/types'

export function CollectionGrid({ products }: { products: Product[] }) {
  const { open } = useQuickView()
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
        {visible.map((p) => {
          const soldOut = !p.product_variants.some((v) => v.stock > 0)
          const oldPrice = p.compare_at_price && p.compare_at_price > p.price ? p.compare_at_price : null
          return (
            <li key={p.id}>
              <button type="button" onClick={() => open(p)} className="group flex w-full flex-col gap-2 text-left">
                <span className="product-photo relative block aspect-[3/4] overflow-hidden rounded-2xl">
                  <img src={cutout(p.front_image_url)} alt="" loading="lazy" className={cn('size-full object-cover transition duration-300 group-hover:scale-105', p.back_image_url && 'group-hover:opacity-0')} />
                  {p.back_image_url && (
                    <img src={cutout(p.back_image_url)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-0 transition duration-300 group-hover:scale-105 group-hover:opacity-100" />
                  )}
                  {(soldOut || oldPrice) && (
                    <span className={cn('absolute left-2 top-2 rounded-full px-3 py-1 text-xs font-bold', soldOut ? 'bg-black text-white' : 'bg-accent text-accent-foreground')}>
                      {soldOut ? 'Sold out' : `Save ${formatBDT(oldPrice! - p.price)}`}
                    </span>
                  )}
                </span>
                <span className="product-text flex flex-col px-1">
                  <span className="text-sm font-bold">{p.name}</span>
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-base font-extrabold text-primary">{formatBDT(p.price)}</span>
                    {oldPrice && <s className="text-xs opacity-75">{formatBDT(oldPrice)}</s>}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
