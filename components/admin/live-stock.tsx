'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { getLiveStock } from '@/lib/admin/stock'
import type { StockByProduct } from '@/lib/admin/stock-data'
import { cn } from '@/lib/utils'

const LOW = 5
const StockContext = createContext<StockByProduct>({})

// Only the numbers are refreshed, so a half-filled product form is never reset.
export function LiveStockProvider({ initial, children }: { initial: StockByProduct; children: React.ReactNode }) {
  const [stock, setStock] = useState(initial)

  useEffect(() => setStock(initial), [initial])

  useEffect(() => {
    async function refresh() {
      if (document.hidden) return
      const fresh = await getLiveStock().catch(() => null)
      if (fresh) setStock(fresh)
    }
    const timer = setInterval(refresh, 10000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  return <StockContext.Provider value={stock}>{children}</StockContext.Provider>
}

export function LiveStock({ productId }: { productId: string }) {
  const sizes = useContext(StockContext)[productId] ?? []
  const left = sizes.reduce((sum, v) => sum + v.stock, 0)
  const sold = sizes.reduce((sum, v) => sum + v.sold, 0)

  if (!sizes.length) return <span className="text-xs text-muted-foreground">Stock not available</span>

  return (
    <span className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold">
        In stock: {left} · Sold: {sold}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {sizes.map((v) => (
          <span key={v.size} className={cn('rounded-lg border px-2 py-1 text-xs leading-tight', v.stock <= LOW && 'border-destructive text-destructive')}>
            <strong className="block">{v.size}</strong>
            <span className="block">{v.stock > 0 ? `${v.stock} left` : 'Out'}</span>
            <span className="block text-muted-foreground">{v.sold} sold</span>
          </span>
        ))}
      </span>
    </span>
  )
}
