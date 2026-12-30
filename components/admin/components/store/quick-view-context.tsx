'use client'

import { createContext, useContext, useState } from 'react'
import { QuickViewModal } from '@/components/store/quick-view-modal'
import type { Product, SizeGuideRow } from '@/lib/types'

interface QuickViewContextValue {
  open: (product: Product) => void
}

const QuickViewContext = createContext<QuickViewContextValue | null>(null)

export function QuickViewProvider({ children, sizeGuide }: { children: React.ReactNode; sizeGuide: SizeGuideRow[] }) {
  const [product, setProduct] = useState<Product | null>(null)
  return (
    <QuickViewContext.Provider value={{ open: setProduct }}>
      {children}
      <QuickViewModal product={product} sizeGuide={sizeGuide} onClose={() => setProduct(null)} />
    </QuickViewContext.Provider>
  )
}

export function useQuickView() {
  const ctx = useContext(QuickViewContext)
  if (!ctx) throw new Error('useQuickView must be used inside QuickViewProvider')
  return ctx
}
