'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { cutout } from '@/lib/cutout'
import { formatBDT } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { Product, RailStyle } from '@/lib/types'

/** Round (carousel) and stacked rails. Swipe or drag to turn, tap the front piece to open it. */
export function Rail3D({ variant, list, active, onSelect, onOpen, onBusy }: {
  variant: Exclude<RailStyle, 'classic'>
  list: Product[]
  active: number
  onSelect: (i: number) => void
  onOpen: (p: Product) => void
  onBusy: (busy: boolean) => void
}) {
  const n = list.length
  const from = useRef<number | null>(null)
  const dragged = useRef(false)
  // The round rail repeats the pieces until the circle is full. `slot` is the place that faces the customer.
  const slots = variant === 'round' && n ? Array.from({ length: n * Math.ceil(10 / n) }, (_, i) => i % n) : list.map((_, i) => i)
  const m = slots.length
  const [slot, setSlot] = useState(active)
  const [hover, setHover] = useState<number | null>(null)
  const front = variant === 'round' ? ((slot % m) + m) % m : active
  // Arrows, autoplay and filters change `active`: turn the short way round to it.
  useEffect(() => {
    setSlot((s) => {
      let d = (((active - s) % n) + n) % n
      if (d > n / 2) d -= n
      return s + d
    })
  }, [active, n])
  function step(d: number) {
    if (variant === 'round') setSlot(slot + d)
    onSelect((((active + d) % n) + n) % n)
  }

  function place(i: number): { style: CSSProperties; hidden: boolean } {
    const k = (((i - front) % m) + m) % m
    if (variant === 'stack') {
      const d = Math.min(k, 4)
      return {
        hidden: k > 3,
        style: { transform: `translateX(calc(${d} * var(--gap) * -1 + var(--gap) * 1.2)) scale(${1 - d * 0.06})`, zIndex: 10 - d, filter: `brightness(${1 - d * 0.09})` },
      }
    }
    // Every hanger sits on the ellipse of the ring.
    const a = (k / m) * Math.PI * 2
    const depth = (Math.cos(a) + 1) / 2
    return {
      hidden: false,
      style: {
        transform: `translateX(calc(var(--radius) * ${Math.sin(a).toFixed(3)})) translateY(calc(var(--tilt) * ${Math.cos(a).toFixed(3)})) scale(${(0.6 + depth * 0.4).toFixed(3)}) scaleX(${(0.36 + depth ** 6 * 0.64).toFixed(3)})`,
        zIndex: Math.round(depth * 100),
        filter: `brightness(${(0.4 + depth * 0.65).toFixed(2)})`,
      },
    }
  }

  return (
    <div
      className={cn('rail3d', `rail3d-${variant}`)}
      onPointerDown={(e) => { from.current = e.clientX; dragged.current = false; onBusy(true) }}
      onPointerMove={(e) => {
        if (from.current === null) return
        const moved = e.clientX - from.current
        if (Math.abs(moved) < 55) return
        step(moved < 0 ? 1 : -1)
        from.current = e.clientX
        dragged.current = true
      }}
      onPointerUp={() => { from.current = null }}
      onPointerCancel={() => { from.current = null }}
      onPointerLeave={(e) => { from.current = null; if (e.pointerType === 'mouse') onBusy(false) }}
    >
      {variant === 'round' && <div aria-hidden className="rail3d-ring" />}
      <ul aria-label="Garment rail">
        {slots.map((index, i) => {
          const p = list[index]
          const { style, hidden } = place(i)
          return (
            <li key={`${p.id}-${i}`} className="rail3d-item" aria-hidden={i >= n || undefined} style={{ ...style, opacity: hidden ? 0 : 1, pointerEvents: hidden ? 'none' : 'auto' }}>
              <button
                type="button"
                tabIndex={hidden || i >= n ? -1 : 0}
                aria-label={`${p.name}, ${formatBDT(p.price)}`}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(i)}
                onPointerLeave={() => setHover(null)}
                onClick={() => {
                  if (dragged.current) return
                  if (i === front) return onOpen(p)
                  if (variant === 'round') {
                    let d = (((i - front) % m) + m) % m
                    if (d > m / 2) d -= m
                    setSlot(slot + d)
                  }
                  onSelect(index)
                }}
              >
                <img src={cutout((hover === i && p.back_image_url) || p.front_image_url)} alt="" draggable={false} />
                {(i === front || variant === 'round') && <span aria-hidden className="rail-tag">{formatBDT(p.price)}</span>}
              </button>
            </li>
          )
        })}
      </ul>
      {variant === 'round' && <p className="rail3d-hint">Swipe to browse collection • Tap to view details</p>}
    </div>
  )
}
