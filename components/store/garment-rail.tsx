'use client'

import { useEffect, useRef, useState } from 'react'
import { useCart } from '@/components/store/cart-context'
import { useQuickView } from '@/components/store/quick-view-context'
import { ThemeSwitcher } from '@/components/store/theme-switcher'
import { cutout } from '@/lib/cutout'
import { formatBDT } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Product, ThemeCode } from '@/lib/types'

export function GarmentRail({ products, logoUrl, defaultTheme }: { products: Product[]; logoUrl: string | null; defaultTheme: ThemeCode }) {
  const { open } = useQuickView()
  const { isOpen } = useCart()
  const [category, setCategory] = useState('All')
  const [active, setActive] = useState(0)
  const [auto, setAuto] = useState(false)
  const list = category === 'All' ? products : products.filter((p) => p.category === category)
  const current = list[active] ?? list[0]
  const track = useRef<HTMLDivElement>(null)
  const scroll = (dir: number) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' })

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
            <button key={c} type="button" aria-pressed={category === c} className={pill(category === c)} onClick={() => { setCategory(c); setActive(0) }}>{c}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <ThemeSwitcher defaultTheme={defaultTheme} />
          <button type="button" aria-pressed={auto} className={pill(auto)} onClick={() => setAuto((v) => !v)}>Autoplay</button>
        </div>
      </div>

      <div className="scene relative flex min-h-[34rem] flex-col justify-between overflow-hidden md:min-h-[40rem]">
        <div aria-hidden className="arch absolute inset-x-[5%] top-8 bottom-24 rounded-t-[50%]" />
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
          <div aria-hidden className="absolute inset-x-4 top-0 h-1.5 rounded-full bg-gradient-to-b from-white via-zinc-300 to-zinc-500 shadow" />
          {[-1, 1].map((dir) => (
            <button key={dir} type="button" aria-label={dir < 0 ? 'Scroll left' : 'Scroll right'} onClick={() => scroll(dir)}
              className={cn('absolute top-1/2 z-20 grid size-10 place-items-center rounded-full bg-white/90 text-2xl text-black shadow', dir < 0 ? 'left-2' : 'right-2')}>
              {dir < 0 ? '‹' : '›'}
            </button>
          ))}
          <div ref={track} className="relative overflow-x-auto px-6 pb-6 [scrollbar-width:none]">
            <ul aria-label="Garment rail" className="mx-auto flex w-max items-start">
              {list.map((p, i) => {
                const on = p.id === current?.id
                return (
                  <li key={p.id} className={'relative w-48 shrink-0 px-2 pt-5 md:w-60'}>
                    <span aria-hidden className="absolute top-0 left-1/2 h-6 w-0.5 bg-zinc-500" />
                    <button
                      type="button"
                      aria-label={`${p.name}, ${formatBDT(p.price)}`}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                      onFocus={(e) => e.currentTarget.matches(':focus-visible') && setActive(i)}
                      onClick={() => open(p)}
                      className="relative block w-full"
                    >
                      <img src={cutout(p.front_image_url)} alt="" className={cn('h-72 w-full origin-top object-contain object-top drop-shadow-xl transition-transform duration-300 md:h-96', on && 'scale-105')} />
                      <span className="absolute top-10 left-1/2 -translate-x-1/2 rotate-[-6deg] rounded bg-white px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-black shadow">{formatBDT(p.price)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        {current ? (
          <div className="relative flex flex-col items-center gap-2 py-5 text-center text-black">
            <p className="font-semibold">{current.name}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => open(current)} className="rounded-full bg-white px-4 py-2 text-sm font-semibold">View product</button>
              <button type="button" onClick={() => open(current)} className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white">Add to bag</button>
            </div>
          </div>
        ) : (
          <p className="relative py-10 text-center text-black">The rail is being restocked.</p>
        )}
      </div>
    </div>
  )
}
