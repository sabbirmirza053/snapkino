'use client'

import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useQuickView } from '@/components/store/quick-view-context'
import { formatBDT } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Product } from '@/lib/types'

export function GarmentRail({ products, storeName, logoUrl }: { products: Product[]; storeName: string; logoUrl: string | null }) {
  const { open } = useQuickView()
  const [active, setActive] = useState(0)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

  if (products.length === 0) {
    return <p className="py-16 text-center text-muted-foreground">The rail is being restocked. Check back soon.</p>
  }

  function focusIndex(i: number) {
    const next = (i + products.length) % products.length
    setActive(next)
    itemRefs.current[next]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
  }

  return (
    <div className="water relative overflow-hidden py-6">
      {/* Watermark behind the garments */}
      <div aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center opacity-20">
        {logoUrl ? (
          <img src={logoUrl} alt="" className="w-2/3 max-w-md" />
        ) : (
          <span className="grid size-72 place-items-center rounded-full border-8 border-current font-display text-9xl font-extrabold">{storeName.slice(0, 1)}</span>
        )}
      </div>
      <div aria-hidden className="absolute inset-x-0 top-9 z-10 mx-2 h-2.5 rounded-full bg-gradient-to-b from-card via-muted-foreground/60 to-foreground/70 shadow-md" />
      <div aria-hidden className="absolute top-6 left-4 z-10 h-8 w-2 rounded-b bg-foreground/70" />
      <div aria-hidden className="absolute top-6 right-4 z-10 h-8 w-2 rounded-b bg-foreground/70" />

      <ul
        aria-label="Garment rail"
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pt-3 pb-6 [scrollbar-width:none] md:gap-6 md:px-10 [&::-webkit-scrollbar]:hidden"
      >
        {products.map((p, i) => {
          const soldOut = p.product_variants.every((v) => v.stock <= 0)
          return (
            <li key={p.id} className="shrink-0 snap-center">
              <button
                ref={(el) => {
                  itemRefs.current[i] = el
                }}
                type="button"
                onClick={() => {
                  setActive(i)
                  open(p)
                }}
                onFocus={() => setActive(i)}
                className="group flex flex-col items-center outline-none animate-rail-in"
                style={{ animationDelay: `${i * 90}ms` }}
                aria-label={`Quick view ${p.name}, ${formatBDT(p.price)}`}
              >
                {/* Hanger */}
                <svg aria-hidden viewBox="0 0 120 50" className="relative z-20 -mb-1 h-12 w-32 text-foreground/80">
                  <path d="M60 2 a6 6 0 1 1 -6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  <path d="M60 14 L8 44 H112 Z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
                </svg>
                <div
                  className={cn(
                    'animate-sway relative w-44 overflow-hidden rounded-t-[2.5rem] rounded-b-xl border-2 bg-card shadow-2xl transition md:w-60',
                    active === i ? 'border-primary shadow-xl' : 'border-transparent',
                    'group-hover:-translate-y-1 group-focus-visible:ring-4 group-focus-visible:ring-ring/50',
                  )}
                  style={{ animationDelay: `${i * -0.8}s` }}
                >
                  <img src={p.front_image_url || '/placeholder.svg'} alt="" className="aspect-[3/4] w-full object-cover" />
                  {soldOut && (
                    <span className="absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-foreground px-3 py-1 text-xs font-semibold text-background">
                      Sold out
                    </span>
                  )}
                </div>
                <span className="glass -mt-5 z-20 rotate-[-3deg] rounded-lg border px-3 py-1 text-sm font-bold shadow-lg">
                  {formatBDT(p.price)}
                </span>
                <span className="glass mt-2 rounded-full px-3 py-0.5 text-sm font-medium">{p.name}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => focusIndex(active - 1)}
          aria-label="Previous garment"
          className="glass rounded-full border p-2.5 hover:bg-card"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          onClick={() => open(products[active])}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Quick view {products[active]?.name}
        </button>
        <button
          type="button"
          onClick={() => focusIndex(active + 1)}
          aria-label="Next garment"
          className="glass rounded-full border p-2.5 hover:bg-card"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>
    </div>
  )
}
