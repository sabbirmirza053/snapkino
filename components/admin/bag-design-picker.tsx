'use client'

import { useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { BagScene } from '@/components/store/bag-scene'
import { BAG_DESIGNS, type BagDesignId } from '@/lib/bag-designs'

const SAMPLE = '/images/cutouts/tee-front.webp'

/** Radio cards inside the settings form, with a preview that replays the real drop. */
export function BagDesignPicker({ value, name, fold }: { value: BagDesignId; name: string; fold: boolean }) {
  const [selected, setSelected] = useState(value)
  const [label, setLabel] = useState(name)
  const [folding, setFolding] = useState(fold)
  const [run, setRun] = useState(0)
  const root = useRef<HTMLFieldSetElement>(null)

  // The preview follows the bag name and fold switch before they are saved.
  useEffect(() => {
    const form = root.current?.closest('form')
    if (!form) return
    const sync = () => {
      const field = (n: string) => form.querySelector<HTMLInputElement>(`[name="${n}"]`)
      setLabel(field('bag_name')?.value.trim() || field('store_name')?.value.trim() || 'SnapKino')
      setFolding(Boolean(field('fold_bag')?.checked))
    }
    form.addEventListener('input', sync)
    return () => form.removeEventListener('input', sync)
  }, [])

  return (
    <fieldset ref={root} className="min-w-0">
      <legend className="mb-1 text-sm font-semibold">Shopping Bag Design</legend>
      <p className="mb-3 text-xs text-muted-foreground">All customers see this when they add to bag. Save settings to publish it.</p>
      <div className="grid gap-3 lg:grid-cols-[1fr_18rem]">
        <div className="grid grid-cols-2 content-start gap-2">
          {BAG_DESIGNS.map((d) => (
            <label key={d.id} className="relative flex cursor-pointer flex-col gap-2 rounded-xl border-2 p-2.5 has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-2">
              <input type="radio" name="bag_design" value={d.id} checked={selected === d.id} onChange={() => setSelected(d.id)} className="peer sr-only" />
              <span className="absolute right-2 top-2 z-10 hidden rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground peer-checked:block">Selected</span>
              <span aria-hidden className="mx-auto block w-full max-w-32">
                <BagScene design={d.id} name={label} />
              </span>
              <span className="text-sm font-semibold leading-tight">
                {d.label}
                <span className="block text-xs font-normal text-muted-foreground">{d.edition}</span>
              </span>
              <span className="mt-auto flex flex-wrap gap-1">
                {[d.material, d.handleLabel].map((badge) => (
                  <span key={badge} className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground">{badge}</span>
                ))}
              </span>
            </label>
          ))}
        </div>

        <div className="flex flex-col items-center justify-end gap-2 self-start overflow-hidden rounded-xl border bg-gradient-to-b from-secondary to-muted p-3">
          <div aria-hidden className="w-full max-w-60 pt-10">
            <BagScene key={`${selected}-${folding}-${run}`} design={selected} name={label} garment={SAMPLE} fold={folding} live />
          </div>
          <button type="button" onClick={() => setRun((n) => n + 1)} className="flex items-center gap-1.5 rounded-full border bg-card px-4 py-2 text-xs font-semibold hover:border-primary">
            <RotateCcw className="size-3.5" aria-hidden /> Drop again
          </button>
        </div>
      </div>
    </fieldset>
  )
}
