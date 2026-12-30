'use client'

import { useEffect, useRef, useState } from 'react'
import './rail.css'
import { Rail3D } from '@/components/store/rail-3d'
import { useCart } from '@/components/store/cart-context'
import { useQuickView } from '@/components/store/quick-view-context'
import { cutout } from '@/lib/cutout'
import { formatBDT } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Product, RailStyle } from '@/lib/types'

export function GarmentRail({ products, logoUrl, autoplay, variant = 'classic' }: { products: Product[]; logoUrl: string | null; autoplay: boolean; variant?: RailStyle }) {
  const { open } = useQuickView()
  const { isOpen } = useCart()
  const [category, setCategory] = useState('All')
  const [active, setActive] = useState(0)
  // The admin turns autoplay on or off; it waits while the customer is using the rail.
  const [busy, setBusy] = useState(false)
  const auto = autoplay && !busy
  const list = category === 'All' ? products : products.filter((p) => p.category === category)
  const current = list[active] ?? list[0]
  const [hover, setHover] = useState<string | null>(null)
  const track = useRef<HTMLDivElement>(null)
  const scroll = (dir: number) => variant !== 'classic' ? setActive((a) => (a + dir + list.length) % list.length) : (swiping.current = true, track.current)?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' })

  // Phones have no hover: swiping turns the garment in focus, a tap turns one, a second tap opens it.
  const touch = useRef(false)
  const swiping = useRef(false)
  function followSwipe() {
    const box = track.current
    if (!box || !swiping.current || auto) return
    const max = box.scrollWidth - box.clientWidth
    if (max <= 0) return
    // The focus point travels from the left edge to the right edge, so the end garments can be reached too.
    const x = box.getBoundingClientRect().left + box.clientWidth * Math.min(1, Math.max(0, box.scrollLeft / max))
    let best = 0
    let dist = Infinity
    box.querySelectorAll('li').forEach((li, i) => {
      const r = li.getBoundingClientRect()
      const d = Math.abs(r.left + r.width / 2 - x)
      if (d < dist) { best = i; dist = d }
    })
    setActive(best)
  }

  // Keep the highlighted garment in view while autoplay runs, without moving the page.
  useEffect(() => {
    const box = track.current
    const item = box?.querySelectorAll('li')[active]
    if (auto && box && item) box.scrollTo({ left: item.offsetLeft - (box.clientWidth - item.clientWidth) / 2, behavior: 'smooth' })
  }, [auto, active])

  useEffect(() => {
    if (!auto || isOpen || list.length < 2) return
    const id = setInterval(() => setActive((a) => (a + 1) % list.length), 2500)
    return () => clearInterval(id)
  }, [auto, isOpen, list.length])

  const pill = (on: boolean) => cn('shrink-0 rounded-full px-3 py-1 text-xs font-semibold', on ? 'bg-black text-white' : 'bg-white/50 text-black')

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--nav)] px-4 pb-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {['All', ...new Set(products.map((p) => p.category))].map((c) => (
            <button key={c} type="button" aria-pressed={category === c} className={pill(category === c)} onClick={() => { setCategory(c); setActive(0) }}>{c} ({c === 'All' ? products.length : products.filter((p) => p.category === c).length})</button>
          ))}
        </div>
      </div>

      <div className={cn(variant === 'round' ? 'scene-studio' : 'scene rail-stage', 'relative flex min-h-[34rem] flex-col justify-between overflow-hidden md:min-h-[40rem]')}>
        {variant !== 'round' && (
          <>
            <div aria-hidden className="arch absolute inset-x-[5%] top-8 bottom-24" />
            <div aria-hidden className="leaves"><i /><i /><i /></div>
          </>
        )}
        <div aria-hidden className="relative grid h-32 place-items-end justify-center">
          {logoUrl ? (
            <img src={logoUrl} alt="" className="h-24 opacity-90" />
          ) : (
            <svg viewBox="0 0 100 70" className="h-24 fill-white">
              {[-60, -30, 0, 30, 60].map((a) => (
                <path key={a} d="M50 66C42 46 42 24 50 6c8 18 8 40 0 60Z" transform={`rotate(${a} 50 66)`} />
              ))}
            </svg>
          )}
        </div>

        <div className="relative">
          {variant !== 'round' && <div aria-hidden className="rail-bar" />}
          {[-1, 1].map((dir) => (
            <button key={dir} type="button" aria-label={dir < 0 ? 'Scroll left' : 'Scroll right'} onClick={() => { setBusy(true); scroll(dir) }}
              className={cn('absolute top-1/2 z-20 grid size-10 place-items-center rounded-full bg-white/90 text-2xl text-black shadow', dir < 0 ? 'left-2' : 'right-2')}>
              {dir < 0 ? '‹' : '›'}
            </button>
          ))}
          {variant !== 'classic' ? (
            <Rail3D variant={variant} list={list} active={list[active] ? active : 0} onSelect={setActive} onOpen={open} onBusy={setBusy} />
          ) : (
          <div ref={track} className="rail-track" onScroll={followSwipe} onTouchStart={() => { swiping.current = true; setBusy(true) }} onPointerEnter={(e) => e.pointerType === 'mouse' && setBusy(true)} onPointerLeave={(e) => e.pointerType === 'mouse' && setBusy(false)} onWheel={() => { swiping.current = false }}>
            <ul aria-label="Garment rail" className="rail-list">
              {list.map((p, i) => {
                const on = p.id === current?.id
                return (
                  <li key={p.id} className={cn('rail-item', on && 'on')}>
                    <div className="rail-btn">
                      <img src={cutout((hover === p.id && p.back_image_url) || p.front_image_url)} alt="" className="rail-img" />
                      <button
                        type="button"
                        aria-label={`${p.name}, ${formatBDT(p.price)}`}
                        onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setActive(i); setHover(p.id) } }}
                        onPointerLeave={() => setHover(null)}
                        onFocus={(e) => e.currentTarget.matches(':focus-visible') && setActive(i)}
                        onPointerDown={(e) => { touch.current = e.pointerType !== 'mouse' }}
                        onClick={() => {
                          if (touch.current && !on) { swiping.current = false; setActive(i) } else open(p)
                          touch.current = false
                        }}
                        className="rail-hit"
                      />
                    </div>
                    <span aria-hidden className="rail-tag">{formatBDT(p.price)}</span>
                  </li>
                )
              })}
            </ul>
          </div>
          )}
        </div>

        {current ? (
          <div className={cn('rail-caption relative flex flex-col items-center gap-2 py-5 text-center', variant === 'round' ? 'text-white' : 'text-foreground')}>
            <p className="font-semibold">{current.name}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => open(current)} className="rounded-full bg-white px-4 py-2 text-sm font-semibold">View product</button>
              <button type="button" onClick={() => open(current)} className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white">Add to bag</button>
            </div>
          </div>
        ) : (
          <p className="relative py-10 text-center text-foreground">The rail is being restocked.</p>
        )}
      </div>
    </div>
  )
}
