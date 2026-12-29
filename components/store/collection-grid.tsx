'use client'

import { useMemo, useState } from 'react'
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

      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
        {visible.map((p) => {
          const soldOut = p.product_variants.every((v) => v.stock <= 0)
          const lowSizes = p.product_variants.filter((v) => v.stock <= 0).map((v) => v.size)
          return (
            <li key={p.id}>
              <button type="button" onClick={() => open(p)} className="group flex w-full flex-col gap-2 text-left">
                <div className="relative overflow-hidden rounded-2xl bg-card">
                  <img
                    src={p.front_image_url || '/placeholder.svg'}
                    alt={p.name}
                    className="aspect-[3/4] w-full object-cover transition-opacity duration-300 group-hover:opacity-0"
                  />
                  <img
                    src={p.back_image_url || p.front_image_url || '/placeholder.svg'}
                    alt=""
                    className="absolute inset-0 aspect-[3/4] w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />
                  {soldOut ? (
                    <span className="absolute top-2 left-2 rounded-full bg-foreground px-2.5 py-1 text-xs font-semibold text-background">Sold out</span>
                  ) : (
                    p.compare_at_price &&
                    p.compare_at_price > p.price && (
                      <span className="absolute top-2 left-2 rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">
                        Save {formatBDT(p.compare_at_price - p.price)}
                      </span>
                    )
                  )}
                  {!soldOut && (
                    <span className="glass absolute inset-x-2 bottom-2 rounded-full py-1.5 text-center text-xs font-semibold">Quick add</span>
                  )}
                </div>
                <div className="flex flex-col gap-0.5 px-1">
                  <span className="text-sm font-semibold leading-tight">{p.name}</span>
                  <span className="flex items-baseline gap-2 text-sm">
                    <span className="font-bold text-primary">{formatBDT(p.price)}</span>
                    {p.compare_at_price && p.compare_at_price > p.price && (
                      <span className="text-xs text-muted-foreground line-through">{formatBDT(p.compare_at_price)}</span>
                    )}
                  </span>
                  {!soldOut && lowSizes.length > 0 && (
                    <span className="text-xs text-muted-foreground">{lowSizes.join(', ')} out of stock</span>
                  )}
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
