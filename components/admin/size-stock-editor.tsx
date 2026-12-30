'use client'

import { useEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { adminInput } from '@/components/admin/action-form'
import { GUIDE_SIZES, MAX_SIZES, MAX_SIZE_LENGTH, cleanSize, compareSizes } from '@/lib/sizes'

type Row = { key: number; size: string; stock: string; sale: string }

const range = (from: number, to: number, step = 1) =>
  Array.from({ length: (to - from) / step + 1 }, (_, i) => String(from + i * step))

const PRESETS = [
  { label: 'Shirt (S–XXXL)', sizes: GUIDE_SIZES },
  { label: 'Shoe (39–45)', sizes: range(39, 45) },
  { label: 'Pant (28–38)', sizes: range(28, 38, 2) },
  { label: 'Cap (Free size)', sizes: ['FREE SIZE'] },
]

export function SizeStockEditor({ variants, discounts }: { variants?: { size: string; stock: number; sale_price?: number | null }[]; discounts?: boolean }) {
  const nextKey = useRef(0)
  const newRow = (size: string, stock = '0', sale = ''): Row => ({ key: nextKey.current++, size, stock, sale })
  const initialRows = () =>
    variants?.length ? variants.map((v) => newRow(v.size, String(v.stock), v.sale_price == null ? '' : String(Number(v.sale_price)))) : GUIDE_SIZES.map((s) => newRow(s))
  const [rows, setRows] = useState<Row[]>(initialRows)
  const root = useRef<HTMLDivElement>(null)

  // The "New product" form is reset after saving; put the default sizes back too.
  useEffect(() => {
    const form = root.current?.closest('form')
    const reset = () => setRows(initialRows())
    form?.addEventListener('reset', reset)
    return () => form?.removeEventListener('reset', reset)
  }, [])

  const change = (key: number, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  // A preset keeps rows that have stock, drops the empty ones and sorts by size.
  const applyPreset = (sizes: string[]) =>
    setRows((all) => {
      const kept = all.filter((r) => Number(r.stock) > 0 || sizes.includes(cleanSize(r.size)))
      const have = new Set(kept.map((r) => cleanSize(r.size)))
      return [...kept, ...sizes.filter((s) => !have.has(s)).map((s) => newRow(s))].sort((a, b) => compareSizes(cleanSize(a.size), cleanSize(b.size)))
    })

  const chip = 'rounded-full border bg-card px-3 py-1 text-xs font-semibold hover:border-primary'

  return (
    <div ref={root} className="flex flex-col gap-2 md:col-span-2">
      <p className="text-xs font-semibold text-muted-foreground">Sizes and stock (type any size: XXL, 42, FREE SIZE){discounts && '. Third box: discount price for that size, leave empty for none'}</p>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.label} type="button" className={chip} onClick={() => applyPreset(p.sizes)}>
            {p.label}
          </button>
        ))}
      </div>
      {variants?.map((v) => <input key={v.size} type="hidden" name="orig_size" value={`${v.stock}:${v.size}`} />)}
      <div className="grid gap-2 sm:grid-cols-2">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-2">
            <input name="size_name" aria-label="Size" placeholder="Size" maxLength={MAX_SIZE_LENGTH} value={r.size}
              onChange={(e) => change(r.key, { size: e.target.value })} className={adminInput} />
            <input name="size_stock" aria-label={`Stock for ${r.size || 'new size'}`} placeholder="Stock" type="number" min={0} step={1} value={r.stock}
              onChange={(e) => change(r.key, { stock: e.target.value })} className={adminInput} />
            {discounts && (
              <input name="size_sale" aria-label={`Discount price for ${r.size || 'new size'}`} placeholder="Discount ৳" type="number" min={0} step="any" value={r.sale}
                onChange={(e) => change(r.key, { sale: e.target.value })} className={adminInput} />
            )}
            <button type="button" aria-label={`Remove size ${r.size}`} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
              className="shrink-0 rounded-lg border p-2 text-destructive">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
      <button type="button" disabled={rows.length >= MAX_SIZES} onClick={() => setRows((all) => [...all, newRow('', '0')])}
        className="inline-flex items-center gap-1 self-start rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50">
        <Plus className="size-4" aria-hidden /> Add size
      </button>
    </div>
  )
}
