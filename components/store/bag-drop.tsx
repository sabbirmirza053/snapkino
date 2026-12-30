'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { cutout } from '@/lib/cutout'
import './bag-drop.css'

export function BagDrop({ name, fold = false }: { name: string; fold?: boolean }) {
  const [drop, setDrop] = useState<{ id: number; image: string; dx: number; dy: number } | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function onAdd(e: Event) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const target = document.querySelector('[data-bag-target]')?.getBoundingClientRect()
      clearTimeout(timer)
      setDrop({
        id: Date.now(),
        image: (e as CustomEvent<string | null>).detail || '/placeholder.svg',
        dx: target ? target.left + target.width / 2 - window.innerWidth / 2 : 0,
        dy: target ? target.top + target.height / 2 - window.innerHeight / 2 : -window.innerHeight / 2,
      })
      timer = setTimeout(() => setDrop(null), fold ? 2900 : 2300)
    }
    window.addEventListener('bag:add', onAdd)
    return () => {
      window.removeEventListener('bag:add', onAdd)
      clearTimeout(timer)
    }
  }, [fold])

  if (!drop) return null
  return (
    <div key={drop.id} aria-hidden className={fold ? 'bd bd-folding' : 'bd'} style={{ '--dx': `${drop.dx}px`, '--dy': `${drop.dy}px` } as CSSProperties}>
      <div className="bd-x">
        <div className="bd-y">
          <div className="bd-scale">
            <div className="bd-shadow" />
            <div className="bd-bag">
              <div className="bd-face bd-back" />
              <Handle className="bd-handle-back" />
              <div className="bd-face bd-left" />
              <div className="bd-face bd-right" />
              <div className="bd-face bd-bottom" />
              {fold ? <FoldItem src={cutout(drop.image)} /> : <img className="bd-item" src={drop.image} alt="" />}
              <div className="bd-face bd-front">
                <span style={{ fontSize: Math.min(26, 240 / name.length), whiteSpace: 'nowrap' }}>{name}</span>
              </div>
              <Handle className="bd-handle-front" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** The garment folds its sides in, then its bottom up, and drops into the bag. */
function FoldItem({ src }: { src: string }) {
  return (
    <div className="bd-fold">
      {['bd-mid-top', 'bd-mid-bottom', 'bd-flap-left', 'bd-flap-right'].map((part) => (
        <img key={part} className={part} src={src} alt="" />
      ))}
    </div>
  )
}

function Handle({ className }: { className: string }) {
  const d = 'M8 60 C8 -8 92 -8 92 60'
  return (
    <svg viewBox="0 0 100 64" className={`bd-handle ${className}`}>
      <path d={d} stroke="var(--bag-deep)" strokeWidth="7" />
      <path d={d} stroke="var(--bag-hi)" strokeWidth="5" strokeDasharray="3 5" />
    </svg>
  )
}
