'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { sizePrice } from '@/lib/pricing'
import type { Size } from '@/lib/types'

export interface CartLine {
  productId: string
  slug: string
  name: string
  image: string | null
  price: number
  size: Size
  color: string
  quantity: number
  maxStock: number
}

interface FreshProduct {
  id: string
  name: string
  price: number | string
  front_image_url: string | null
  product_variants: { size: Size; stock: number; sale_price?: number | string | null }[]
}

interface CartContextValue {
  hydrated: boolean
  /** Re-reads price and stock from the server. Returns false if the check failed. */
  refresh: () => Promise<boolean>
  lines: CartLine[]
  count: number
  subtotal: number
  isOpen: boolean
  setOpen: (open: boolean) => void
  add: (line: CartLine) => void
  updateQuantity: (key: string, quantity: number) => void
  remove: (key: string) => void
  clear: () => void
}

const CartContext = createContext<CartContextValue | null>(null)
const STORAGE_KEY = 'snapkino-bag-v1'
export const MAX_PER_LINE = 10

export const lineKey = (l: Pick<CartLine, 'productId' | 'size' | 'color'>) => `${l.productId}:${l.size}:${l.color}`

function applyFresh(lines: CartLine[], products: FreshProduct[], checked: Set<string>) {
  return lines.flatMap((l) => {
    if (!checked.has(l.productId)) return [l]
    const p = products.find((x) => x.id === l.productId)
    const variant = p?.product_variants.find((v) => v.size === l.size)
    const stock = variant?.stock ?? 0
    if (!p || stock <= 0) return []
    return [{ ...l, name: p.name, image: p.front_image_url, price: sizePrice(p.price, variant), maxStock: stock, quantity: Math.min(l.quantity, stock, MAX_PER_LINE) }]
  })
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [isOpen, setOpen] = useState(false)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) setLines(JSON.parse(raw) as CartLine[])
    } catch {
      // Corrupt bag data is discarded.
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (hydrated) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
  }, [lines, hydrated])

  const linesRef = useRef(lines)
  linesRef.current = lines

  const refresh = useCallback(async () => {
    const before = linesRef.current
    if (!before.length) return true
    const ids = Array.from(new Set(before.map((l) => l.productId)))
    try {
      const res = await fetch('/api/cart/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      })
      if (!res.ok) return false
      const { products } = (await res.json()) as { products: FreshProduct[] }
      const checked = new Set(ids)
      const after = applyFresh(before, products, checked)
      const changed =
        after.length !== before.length ||
        after.some((l, i) => l.price !== before[i].price || l.quantity !== before[i].quantity)
      setLines((current) => applyFresh(current, products, checked))
      if (changed) toast.info('Your bag was updated to the latest price and stock.', { id: 'bag-updated' })
      return true
    } catch {
      return false
    }
  }, [])

  useEffect(() => {
    if (isOpen) void refresh()
  }, [isOpen, refresh])

  const add = useCallback((line: CartLine) => {
    window.dispatchEvent(new CustomEvent('bag:add', { detail: line.image }))
    setLines((prev) => {
      const key = lineKey(line)
      const existing = prev.find((l) => lineKey(l) === key)
      const cap = Math.min(line.maxStock, MAX_PER_LINE)
      if (existing) {
        return prev.map((l) =>
          lineKey(l) === key ? { ...l, maxStock: line.maxStock, quantity: Math.min(cap, l.quantity + line.quantity) } : l,
        )
      }
      return [...prev, { ...line, quantity: Math.min(cap, line.quantity) }]
    })
  }, [])

  const updateQuantity = useCallback((key: string, quantity: number) => {
    setLines((prev) =>
      prev.map((l) =>
        lineKey(l) === key ? { ...l, quantity: Math.max(1, Math.min(quantity, l.maxStock, MAX_PER_LINE)) } : l,
      ),
    )
  }, [])

  const remove = useCallback((key: string) => setLines((prev) => prev.filter((l) => lineKey(l) !== key)), [])
  const clear = useCallback(() => setLines([]), [])

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((s, l) => s + l.quantity, 0)
    const subtotal = lines.reduce((s, l) => s + l.quantity * l.price, 0)
    return { lines, count, subtotal, isOpen, hydrated, refresh, setOpen, add, updateQuantity, remove, clear }
  }, [lines, isOpen, hydrated, refresh, add, updateQuantity, remove, clear])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
