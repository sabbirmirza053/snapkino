'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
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

interface CartContextValue {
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

  const add = useCallback((line: CartLine) => {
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
    return { lines, count, subtotal, isOpen, setOpen, add, updateQuantity, remove, clear }
  }, [lines, isOpen, add, updateQuantity, remove, clear])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
